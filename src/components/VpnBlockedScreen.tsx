import { RefreshCw, ShieldAlert } from 'lucide-react';

interface VpnBlockedScreenProps {
  reason?: string;
  ip?: string;
  country?: string;
  checking?: boolean;
  onRecheck: () => void;
}

export function VpnBlockedScreen({
  reason,
  ip,
  country,
  checking = false,
  onRecheck,
}: VpnBlockedScreenProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#090D16] text-slate-100 p-6">
      <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#111827] p-7 sm:p-8 shadow-2xl text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-white">
            VPN / Proxy Detected
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            VPN / Proxy Detected. Please disable your VPN to access Lanka A/L Vault.
          </p>
        </div>

        {(reason || ip || country) && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-left text-xs space-y-1 text-slate-400 font-mono-tabular">
            {reason && (
              <p className="text-red-300 font-sans font-semibold">{reason}</p>
            )}
            {ip && <p>IP Address: {ip}</p>}
            {country && <p>Location: {country}</p>}
          </div>
        )}

        <button
          type="button"
          disabled={checking}
          onClick={onRecheck}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-3 text-sm font-semibold text-white transition-colors"
        >
          <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Checking Network...' : 'Recheck Connection'}</span>
        </button>
      </div>
    </div>
  );
}
