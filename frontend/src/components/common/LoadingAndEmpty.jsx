import React from 'react';
import { Loader2, Inbox } from 'lucide-react';

export const Loading = ({ message = 'Yükleniyor, lütfen bekleyin...', size = 'md' }) => {
  const iconSize = size === 'sm' ? 20 : size === 'lg' ? 36 : 28;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', textAlign: 'center' }}>
      <Loader2 size={iconSize} style={{ color: 'var(--brand)', animation: 'spin 1s linear infinite' }} />
      <p style={{ marginTop: '12px', fontSize: '13.5px', color: 'var(--text-muted)', fontWeight: 500 }}>
        {message}
      </p>
    </div>
  );
};

export const EmptyState = ({
  title = 'Kayıt Bulunamadı',
  message = 'Gösterilecek veri bulunamadı.',
  icon = null,
  action = null
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', textAlign: 'center' }}>
      <div style={{
        width: '48px',
        height: '48px',
        borderRadius: '50%',
        backgroundColor: '#F1F5F9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#94A3B8',
        marginBottom: '12px'
      }}>
        {icon || <Inbox size={24} />}
      </div>
      <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '4px' }}>
        {title}
      </h4>
      <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '360px', lineHeight: 1.5 }}>
        {message}
      </p>
      {action && <div style={{ marginTop: '16px' }}>{action}</div>}
    </div>
  );
};

export const SkeletonRows = ({ count = 5, columns = 4 }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px' }}>
      {Array.from({ length: count }).map((_, rIdx) => (
        <div key={rIdx} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          {Array.from({ length: columns }).map((_, cIdx) => (
            <div
              key={cIdx}
              style={{
                height: '20px',
                backgroundColor: '#E2E8F0',
                borderRadius: '4px',
                flex: cIdx === 0 ? 1 : 2,
                animation: 'pulse 1.5s infinite ease-in-out'
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
