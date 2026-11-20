import React from 'react';
import { Modal } from './Modal';
import { AlertTriangle } from 'lucide-react';

export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Silme Onayı',
  message = 'Bu kaydı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
  confirmText = 'Evet, Sil',
  cancelText = 'Vazgeç',
  loading = false
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="440px">
      <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          backgroundColor: '#FEE2E2',
          color: '#B91C1C',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <AlertTriangle size={22} />
        </div>
        <div>
          <p style={{ fontSize: '13.5px', color: '#475569', lineHeight: 1.5 }}>
            {message}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
        <button type="button" onClick={onClose} className="btn btn-outline" disabled={loading}>
          {cancelText}
        </button>
        <button type="button" onClick={onConfirm} className="btn btn-danger" disabled={loading}>
          {loading ? 'İşleniyor...' : confirmText}
        </button>
      </div>
    </Modal>
  );
};
