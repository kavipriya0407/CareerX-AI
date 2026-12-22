import React from 'react';

const Card = ({ children, className = '', hover = false, ...props }) => {
  return (
    <div
      className={`bg-white/95 backdrop-blur-sm rounded-2xl border border-violet-100/80 shadow-[0_6px_24px_-6px_rgba(91,33,182,0.08)] transition-all duration-200 ${
        hover ? 'hover:shadow-[0_14px_30px_-8px_rgba(91,33,182,0.14)] hover:border-violet-200 hover:-translate-y-0.5' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ children, className = '' }) => (
  <div className={`p-6 border-b border-slate-100 ${className}`}>{children}</div>
);

export const CardTitle = ({ children, className = '' }) => (
  <h3 className={`font-semibold text-slate-900 text-lg tracking-tight ${className}`}>{children}</h3>
);

export const CardDescription = ({ children, className = '' }) => (
  <p className={`text-sm text-slate-500 mt-1 leading-relaxed ${className}`}>{children}</p>
);

export const CardContent = ({ children, className = '' }) => (
  <div className={`p-6 ${className}`}>{children}</div>
);

export const CardFooter = ({ children, className = '' }) => (
  <div className={`p-6 pt-0 border-t border-slate-100 flex items-center ${className}`}>{children}</div>
);

export default Card;
