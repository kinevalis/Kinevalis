import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import {
  MAX_OPERATOR_PIN_LENGTH,
  sanitizeOperatorPinInput,
} from '../../utils/authCodes';

interface OperatorPinFieldProps {
  id: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  helperText?: string;
  required?: boolean;
  accent?: 'neutral' | 'blue';
  autoFocus?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  statusBadge?: 'set' | 'unset';
  inputSize?: 'md' | 'lg';
}

export function OperatorPinField({
  id,
  label = 'PIN Operatore (4–8 cifre)',
  value,
  onChange,
  placeholder = 'Es. 1234',
  helperText,
  required = false,
  accent = 'neutral',
  autoFocus = false,
  disabled = false,
  hasError = false,
  statusBadge,
  inputSize = 'md',
}: OperatorPinFieldProps) {
  const [visible, setVisible] = useState(false);

  const focusBorderClass = hasError
    ? 'border-[#DC2626] dark:border-[#EF4444] bg-white dark:bg-[#111113]'
    : accent === 'blue'
    ? 'border-slate-200/80 dark:border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
    : 'border-slate-200/80 dark:border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800';

  const heightClass = inputSize === 'lg' ? 'h-11 text-[15px]' : 'h-10 text-[14px]';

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
            {statusBadge === 'set' ? 'Impostato' : 'Non impostato'}
          </span>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={MAX_OPERATOR_PIN_LENGTH}
          value={value}
          onChange={(e) => onChange(sanitizeOperatorPinInput(e.target.value))}
          placeholder={placeholder}
          className={`w-full ${heightClass} rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border pl-3 pr-10 font-semibold tracking-[0.22em] tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors disabled:opacity-50 ${focusBorderClass}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Nascondi PIN Operatore' : 'Mostra PIN Operatore'}
          title={visible ? 'Nascondi PIN' : 'Mostra PIN'}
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
