import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Loader2, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import {
  diagnoseErrorWithAi,
  recordHealthIncident,
  repairCorruptedLocalStorage,
  type AiDiagnosisResponse,
} from '../lib/selfHealingGuard.ts';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  repairedKeys: string[];
  diagnosing: boolean;
  diagnosis: AiDiagnosisResponse | null;
  resetCounter: number;
}

export class GlobalErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
    repairedKeys: [],
    diagnosing: false,
    diagnosis: null,
    resetCounter: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const repairedKeys = repairCorruptedLocalStorage();
    recordHealthIncident({
      source: 'react-boundary',
      severity: 'repaired',
      title: 'UI crash intercepted & contained',
      message: (error.message || 'Render error').slice(0, 220),
      resolution:
        repairedKeys.length > 0
          ? `Repaired ${repairedKeys.length} corrupted storage key(s). Ready to resume.`
          : 'Component state isolated. Ready for instant recovery.',
    });

    this.setState({ repairedKeys, diagnosing: true, diagnosis: null });

    void diagnoseErrorWithAi({
      errorMessage: error.message || 'UI render crash',
      stack: info.componentStack || error.stack,
      source: 'react-boundary',
    }).then((diagnosis) => {
      this.setState({ diagnosis, diagnosing: false });
    });
  }

  handleAutoFixAndResume = () => {
    repairCorruptedLocalStorage();
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      repairedKeys: [],
      diagnosing: false,
      diagnosis: null,
      resetCounter: prev.resetCounter + 1,
    }));
  };

  render() {
    if (!this.state.hasError) {
      return <div key={this.state.resetCounter}>{this.props.children}</div>;
    }

    const { errorMessage, repairedKeys, diagnosing, diagnosis } = this.state;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090D16] text-slate-100 p-4">
        <div className="w-full max-w-lg rounded-2xl border border-blue-500/35 bg-[#111827] p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                Self-Healing Guard Activated
              </h1>
              <p className="text-xs text-slate-400">
                An unexpected error was intercepted before affecting your app.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3.5 text-xs font-mono-tabular text-amber-300 break-words">
            {errorMessage}
          </div>

          {repairedKeys.length > 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              Auto-repaired corrupted storage key(s): {repairedKeys.join(', ')}
            </div>
          )}

          <div className="rounded-xl border border-blue-500/25 bg-blue-600/8 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-400">
              {diagnosing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{diagnosing ? 'AI diagnosing issue...' : 'AI Diagnosis & Recovery'}</span>
            </div>
            {diagnosis ? (
              <div className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                <p>{diagnosis.diagnosisEn}</p>
                <p className="text-slate-300">{diagnosis.diagnosisSi}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Checking cached state and preparing a safe recovery path.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={this.handleAutoFixAndResume}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Auto-Fix &amp; Resume Now</span>
          </button>
        </div>
      </div>
    );
  }
}
