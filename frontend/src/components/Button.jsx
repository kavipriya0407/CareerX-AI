import React from 'react';
import { Loader2 } from 'lucide-react';

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  icon: Icon,
  type = 'button',
  onClick,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] hover:from-[#4919BF] hover:to-[#3A56D4] text-white shadow-md shadow-[#5420D6]/25 hover:shadow-lg hover:shadow-[#792EFF]/30 focus:ring-[#792EFF] active:scale-[0.98]',
    secondary: 'bg-[#14133B] hover:bg-[#1E1B4B] text-white shadow-sm focus:ring-slate-700 active:scale-[0.98]',
    outline: 'border border-violet-200 hover:border-violet-400 bg-white text-slate-700 hover:bg-violet-50/60 focus:ring-violet-500',
    ghost: 'text-slate-600 hover:text-violet-700 hover:bg-violet-50 focus:ring-violet-300',
    subtle: 'bg-violet-50 text-violet-700 hover:bg-violet-100 focus:ring-violet-400',
    glass: 'bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-sm focus:ring-violet-400 active:scale-[0.98]',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-500',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2.5 gap-2',
    lg: 'text-base px-5 py-3 gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : Icon ? (
        <Icon className="w-4 h-4 text-current" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
