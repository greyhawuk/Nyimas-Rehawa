import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan pada aplikasi.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyDetail = `${parsed.error} (${parsed.operationType} · ${parsed.path || 'koleksi'})`;
        }
      } catch {
        // Not a JSON FirestoreErrorInfo string
      }

      return (
        <div className="min-h-screen bg-[#F8F3F0] text-[#2A173B] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5D9EC] rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#8C2D19]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-2xl font-semibold">
                Kendala Akses Data
              </h1>
            </div>
            <p className="text-sm text-[#5E4D6E] leading-relaxed">
              Permintaan ke sistem Perpustakaan Meliorema tidak dapat diselesaikan. Hal ini
              biasanya terjadi jika izin peran Anda tidak mencukupi atau koneksi basis data
              sedang terputus.
            </p>
            <div className="bg-[#F3EBF8] border border-[#E5D9EC] rounded-lg p-3 text-xs font-mono text-[#4A385C] break-words">
              {friendlyDetail}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#48246A] text-white text-sm font-medium rounded-lg hover:bg-[#371A53] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
