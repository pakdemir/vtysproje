import React from 'react';
import { Search, X, AlertCircle } from 'lucide-react';

export const Input = ({
  label,
  required = false,
  helperText,
  error,
  prefixIcon,
  className = '',
  id,
  ...props
}) => {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={`form-group ${className}`.trim()}>
      {label && (
        <label htmlFor={inputId} className="form-label">
          <span>
            {label}
            {required && <span className="form-required">*</span>}
          </span>
        </label>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {prefixIcon && (
          <span style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)', display: 'flex' }}>
            {prefixIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`form-control ${error ? 'border-danger' : ''}`}
          style={prefixIcon ? { paddingLeft: '38px' } : {}}
          {...props}
        />
      </div>
      {error && (
        <div className="form-error">
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}
      {!error && helperText && <div className="form-helper">{helperText}</div>}
    </div>
  );
};

export const Select = ({
  label,
  required = false,
  helperText,
  error,
  options = [],
  placeholder = 'Seçiniz...',
  className = '',
  id,
  children,
  ...props
}) => {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={`form-group ${className}`.trim()}>
      {label && (
        <label htmlFor={selectId} className="form-label">
          <span>
            {label}
            {required && <span className="form-required">*</span>}
          </span>
        </label>
      )}
      <select
        id={selectId}
        className={`form-control ${error ? 'border-danger' : ''}`}
        {...props}
      >
        {!children && placeholder && <option value="">{placeholder}</option>}
        {children ||
          options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </select>
      {error && (
        <div className="form-error">
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}
      {!error && helperText && <div className="form-helper">{helperText}</div>}
    </div>
  );
};

export const Textarea = ({
  label,
  required = false,
  helperText,
  error,
  className = '',
  id,
  rows = 3,
  ...props
}) => {
  const areaId = id || (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={`form-group ${className}`.trim()}>
      {label && (
        <label htmlFor={areaId} className="form-label">
          <span>
            {label}
            {required && <span className="form-required">*</span>}
          </span>
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        className={`form-control ${error ? 'border-danger' : ''}`}
        {...props}
      />
      {error && (
        <div className="form-error">
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}
      {!error && helperText && <div className="form-helper">{helperText}</div>}
    </div>
  );
};

export const SearchInput = ({
  value,
  onChange,
  onClear,
  placeholder = 'Arama yapın...',
  className = '',
  ...props
}) => {
  return (
    <div className={`search-wrapper ${className}`.trim()}>
      <Search size={16} className="search-icon" />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          className="clear-btn"
          title="Temizle"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
};
