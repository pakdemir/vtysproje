import React from 'react';

export const Card = ({
  children,
  className = '',
  style,
  ...props
}) => {
  return (
    <div className={`card ${className}`.trim()} style={style} {...props}>
      {children}
    </div>
  );
};

export const CardHeader = ({
  title,
  subtitle,
  icon,
  action,
  children,
  className = ''
}) => {
  return (
    <div className={`card-header ${className}`.trim()}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {icon && (
          <div style={{ color: 'var(--brand)', display: 'flex' }}>
            {icon}
          </div>
        )}
        <div>
          {title && <div className="card-title">{title}</div>}
          {subtitle && <div className="card-subtitle">{subtitle}</div>}
        </div>
      </div>
      {action && <div>{action}</div>}
      {children}
    </div>
  );
};

export const CardBody = ({
  children,
  className = '',
  style
}) => {
  return (
    <div className={`card-body ${className}`.trim()} style={style}>
      {children}
    </div>
  );
};

export const CardFooter = ({
  children,
  className = '',
  style
}) => {
  return (
    <div className={`card-footer ${className}`.trim()} style={style}>
      {children}
    </div>
  );
};
