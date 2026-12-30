import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#4F46E5] text-white hover:bg-[#4338CA] active:scale-[0.98] disabled:bg-[#4F46E5]/50',
  secondary:
    'bg-white dark:bg-[#171A24] text-[#171923] dark:text-slate-100 border border-[#E7E9EF] dark:border-[#2A3042] hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] active:scale-[0.98]',
  tertiary:
    'bg-transparent text-[#4F46E5] dark:text-indigo-400 hover:bg-[#4F46E5]/8 dark:hover:bg-indigo-500/10 active:scale-[0.98]',
  destructive:
    'bg-[#D94848] text-white hover:bg-[#C03A3A] active:scale-[0.98] disabled:bg-[#D94848]/50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-12 px-6 text-sm rounded-xl gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} /> : icon}
      {children}
    </button>
  );
};
