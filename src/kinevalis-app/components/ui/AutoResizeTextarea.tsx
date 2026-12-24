import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

interface AutoResizeTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'> {
  minRows?: number;
  minHeightPx?: number;
}

export function AutoResizeTextarea({
  value,
  onChange,
  onInput,
  minRows = 4,
  minHeightPx = 108,
  className = '',
  ...rest
}: AutoResizeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.max(el.scrollHeight, minHeightPx);
    el.style.height = `${nextHeight}px`;
  }, [minHeightPx]);

  useLayoutEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  useEffect(() => {
    const handleResize = () => adjustHeight();
    window.addEventListener('resize', handleResize);
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(adjustHeight);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [adjustHeight]);

  return (
    <textarea
      ref={textareaRef}
      rows={minRows}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        adjustHeight();
      }}
      onInput={(e) => {
        onInput?.(e);
        adjustHeight();
      }}
      className={`w-full min-w-0 overflow-hidden resize-none ${className}`}
      {...rest}
    />
  );
}
