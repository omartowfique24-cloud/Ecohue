import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'কিছু একটি সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) {
        readable = parsed.error.includes('permission')
          ? 'এই কাজটির জন্য আপনার প্রয়োজনীয় অনুমতি নেই। অনুগ্রহ করে সঠিক অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
          : parsed.error;
      }
    } catch {
      if (error.message && error.message.length < 180) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
            <img
              src="/assets/aistudio/image_df55d068.png"
              alt="Ecohue"
              className="w-16 h-16 mx-auto mb-4 rounded-xl object-contain"
              referrerPolicy="no-referrer"
            />
            <h1 className="text-xl font-bold text-slate-900 mb-2">দুঃখিত, একটি ত্রুটি ঘটেছে</h1>
            <p className="text-sm text-slate-600 mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              পেজ রিলোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
