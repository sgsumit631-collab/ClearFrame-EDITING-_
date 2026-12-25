import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
} else if ('serviceWorker' in navigator) {
  // Clean up any stale dev service worker from earlier preview sessions
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const registration of registrations) {
        registration.unregister().catch(() => {});
      }
    })
    .catch(() => {});
}

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected display error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ClearFrame UI error]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-[#121417] border border-white/15 p-6 text-center space-y-4">
            <h1 className="text-lg font-semibold text-white">ClearFrame Reload Karein</h1>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Screen load hone mein ek error aa gaya. Niche button dabakar app ko refresh karein.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#F5A623] hover:bg-[#F7B84B] text-[#0B0C0E] text-xs font-semibold transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
