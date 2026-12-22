import React from 'react';
import Card from './Card';
import { TrendingUp, TrendingDown } from 'lucide-react';

const StatCard = ({
  title,
  value,
  subtitle,
  change,
  isPositive = true,
  icon: Icon,
  iconColor = 'text-violet-600',
  iconBg = 'bg-violet-50',
  badgeText,
  onClick,
  actionHint,
}) => {
  return (
    <Card
      hover
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`p-6 ${onClick ? 'cursor-pointer hover:ring-2 hover:ring-[#792EFF]/35' : ''}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{value}</span>
            {badgeText && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-violet-50 text-violet-700">
                {badgeText}
              </span>
            )}
          </div>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
          {actionHint && (
            <p className="text-[11px] font-semibold text-[#5420D6] mt-2">{actionHint} &rarr;</p>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl ${iconBg} ${iconColor} shadow-sm ring-1 ring-black/5`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {change !== undefined && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs">
          {isPositive ? (
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
          )}
          <span className={isPositive ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>
            {change}
          </span>
          <span className="text-slate-400">vs last month</span>
        </div>
      )}
    </Card>
  );
};

export default StatCard;
