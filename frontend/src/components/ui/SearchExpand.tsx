import React, { useRef, useState } from 'react';

export interface SearchExpandProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: (value: string) => void;
}

/**
 * Reusable expandable navbar search control.
 */
export function SearchExpand({
  value,
  onChange,
  placeholder = 'Search complaints...',
  onSubmit,
}: SearchExpandProps) {
  const [expanded, setExpanded] = useState(value.length > 0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleToggle = () => {
    setExpanded(true);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && value.length === 0) {
      setExpanded(false);
      inputRef.current?.blur();
    }
    if (e.key === 'Enter' && onSubmit) {
      e.preventDefault();
      onSubmit(value);
    }
  };

  return (
    <div
      className="cp-search"
      style={{ width: expanded || value.length > 0 ? '240px' : '40px' }}
    >
      <button
        type="button"
        className="cp-search__btn"
        aria-label="Open search"
        onClick={handleToggle}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="search"
        className="cp-search__input"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onFocus={() => setExpanded(true)}
        onBlur={() => {
          if (value.length === 0) setExpanded(false);
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
