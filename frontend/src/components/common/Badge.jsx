import React from 'react';

export const Badge = ({
  children,
  variant = 'neutral', // 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'danger'
  size = 'md',
  dot = false,
  className = '',
  ...props
}) => {
  return (
    <span className={`badge badge-${variant} ${className}`.trim()} {...props}>
      {dot && (
        <span
          className={`status-dot ${
            variant === 'success' ? 'status-dot-active' : 'status-dot-inactive'
          }`}
        />
      )}
      {children}
    </span>
  );
};

export const GradeBadge = ({ grade }) => {
  if (!grade) {
    return <span className="badge badge-neutral">-</span>;
  }
  const cleanGrade = grade.trim().toUpperCase();
  const gradeClass = `grade-${cleanGrade}`;

  return (
    <span className={`grade-badge ${gradeClass}`} title={`Harf Notu: ${cleanGrade}`}>
      {cleanGrade}
    </span>
  );
};

export const StatusIndicator = ({ active, activeText = 'Aktif', inactiveText = 'Pasif' }) => {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 500 }}>
      <span className={`status-dot ${active ? 'status-dot-active' : 'status-dot-inactive'}`} />
      <span style={{ color: active ? 'var(--success)' : 'var(--text-muted)' }}>
        {active ? activeText : inactiveText}
      </span>
    </span>
  );
};
