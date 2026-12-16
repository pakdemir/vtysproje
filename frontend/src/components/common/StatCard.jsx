import React from 'react';

export const StatCard = ({
  title,
  value,
  icon,
  iconBg = '#EFF6FF',
  iconColor = '#2563EB',
  badgeText,
  badgeVariant = 'success',
  footer,
  className = '',
  onClick
}) => {
  return (
    <div
      className={`stat-card ${className}`.trim()}
      style={onClick ? { cursor: 'pointer' } : {}}
      onClick={onClick}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="stat-label">{title}</div>
        <div className="stat-value">{value ?? '-'}</div>
        {(badgeText || footer) && (
          <div className="stat-footer">
            {badgeText && (
              <span className={`badge badge-${badgeVariant}`} style={{ fontSize: '11px', padding: '1px 6px' }}>
                {badgeText}
              </span>
            )}
            {footer && <span>{footer}</span>}
          </div>
        )}
      </div>

      {icon && (
        <div
          className="stat-icon-wrapper"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          {icon}
        </div>
      )}
    </div>
  );
};
