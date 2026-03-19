import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

export function ConfirmDialog({
  open, onClose, onConfirm, title = 'Confirm', message,
  confirmLabel = 'Confirm', danger = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="flex items-start gap-3 mb-6">
        <AlertTriangle className={`mt-0.5 shrink-0 ${danger ? 'text-accent-red' : 'text-accent-amber'}`} size={20} />
        <p className="text-text-secondary">{message}</p>
      </div>
      <div className="flex justify-end gap-3">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded border border-border text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors text-sm"
        >
          Cancel
        </button>
        <button
          onClick={() => { onConfirm(); onClose(); }}
          className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
            danger
              ? 'bg-accent-red text-white hover:bg-red-400'
              : 'bg-accent-blue text-white hover:bg-blue-400'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
