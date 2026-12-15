import { useEffect, useState } from 'react';

interface ProtectionState {
  isObscured: boolean;
  reason: string;
  resume: () => void;
}

export function useContentProtection(enabled: boolean): ProtectionState {
  const [isObscured, setIsObscured] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!enabled) {
      setIsObscured(false);
      setReason('');
      return;
    }

    const triggerShield = (msg: string) => {
      setReason(msg);
      setIsObscured(true);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        navigator.clipboard?.writeText('').catch(() => undefined);
        triggerShield('Screen capture shortcut detected. Protected academic content has been obscured.');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(key)) {
        e.preventDefault();
        triggerShield('Saving, printing, and source inspection are disabled for protected A/L Vault content.');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && ['c', 'x'].includes(key)) {
        const target = e.target as HTMLElement | null;
        const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
        if (!isInput) {
          e.preventDefault();
        }
      }

      if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key))) {
        e.preventDefault();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerShield('Tab switch detected. Content is paused to prevent unauthorized screen capture.');
      }
    };

    const handleWindowBlur = () => {
      triggerShield('Window focus lost. Click below to safely resume viewing your study material.');
    };

    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [enabled]);

  return {
    isObscured,
    reason,
    resume: () => {
      setIsObscured(false);
      setReason('');
    },
  };
}
