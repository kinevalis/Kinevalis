import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PrivatePasswordFieldProps {
  id: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  helperText?: string;
  required?: boolean;
  accent?: 'neutral' | 'blue';
  autoComplete?: 'new-password' | 'current-password' | 'off';
  autoFocus?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  statusBadge?: 'set' | 'unset';
}

export function PrivatePasswordField({
  id,
  label = 'Password privata',
  value,
  onChange,
  placeholder = 'Almeno 4 caratteri',
  helperText,
  required = false,
  accent = 'blue',
  autoComplete = 'new-password',
  autoFocus = false,
  disabled = false,
  hasError = false,
  statusBadge,
}: PrivatePasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const focusBorderClass = hasError
    ? 'border-red-600 dark:border-[#EF4444] bg-white dark:bg-[#111113]'
    : accent === 'neutral'
    ? 'border-slate-200/80 dark:border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800'
    : 'border-slate-200/80 dark:border-transparent focus:border-blue-600 dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800';

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
        >
          {label}
          {required ? ' *' : ''}
        </label>
        {statusBadge && (
          <span
            className={`text-[11px] font-semibold ${
              statusBadge === 'set'
                ? 'text-emerald-700 dark:text-[#10B981]'
                : 'text-slate-500 dark:text-[#8E8E93]'
            }`}
          >
            {statusBadge === 'set' ? 'Impostata' : 'Non impostata'}
          </span>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={128}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border pl-3 pr-10 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors disabled:opacity-50 ${focusBorderClass}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Nascondi password privata' : 'Mostra password privata'}
          title={visible ? 'Nascondi password' : 'Mostra password'}
          className="absolute right-1.5 h-8 w-8 rounded-lg text-slate-500 dark:text-[#8E8E93] hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
        >
          {visible ? (
            <EyeOff strokeWidth={1.75} className="w-4 h-4" />
          ) : (
            <Eye strokeWidth={1.75} className="w-4 h-4" />
          )}
        </button>
      </div>

      {helperText && (
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#8E8E93]">
          {helperText}
        </p>
      )}
    </div>
  );
}
