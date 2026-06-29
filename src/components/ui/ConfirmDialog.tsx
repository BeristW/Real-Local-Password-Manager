import { useState, useEffect, useRef, useCallback } from 'react';
import { t } from '@/lib/i18n';

interface ConfirmDialogProps {
  open: boolean;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}

function ConfirmDialog({ open, message, onConfirm, onCancel, danger = false }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => cancelRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') onConfirm();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onConfirm, onCancel]);

  if (!open) return null;

  return (
    <div className="confirm-dialog-overlay">
      <div className="confirm-dialog">
        <p>{message}</p>
        <div className="confirm-dialog-actions">
          <button ref={cancelRef} onClick={onCancel} className="btn-ghost" style={{ height: 'auto', padding: '8px 16px' }}>
            {t('entryList.cancel')}
          </button>
          <button onClick={onConfirm}
            style={{ padding: '8px 16px', borderRadius: 'var(--radius-md)', border: 'none', background: danger ? 'var(--red)' : 'var(--accent)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s' }}>
            {t('common.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

let _showConfirm: ((msg: string, danger?: boolean) => Promise<boolean>) | null = null;

export function getConfirm(): (msg: string, danger?: boolean) => Promise<boolean> {
  if (_showConfirm) return _showConfirm;
  // This will be set up by ConfirmProvider
  return () => Promise.resolve(false);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ open: boolean; message: string; danger: boolean; resolve: (v: boolean) => void } | null>(null);

  useEffect(() => {
    _showConfirm = (msg: string, danger?: boolean) => {
      return new Promise<boolean>((resolve) => {
        setState({ open: true, message: msg, danger: danger || false, resolve });
      });
    };
    return () => { _showConfirm = null; };
  }, []);

  const handleConfirm = () => {
    state?.resolve(true);
    setState(null);
  };

  const handleCancel = () => {
    state?.resolve(false);
    setState(null);
  };

  return (
    <>
      {children}
      {state && (
        <ConfirmDialog
          open={state.open}
          message={state.message}
          danger={state.danger}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </>
  );
}

export function useConfirm() {
  const confirm = useCallback(async (msg: string, danger?: boolean): Promise<boolean> => {
    if (_showConfirm) return _showConfirm(msg, danger);
    return false;
  }, []);
  return confirm;
}
