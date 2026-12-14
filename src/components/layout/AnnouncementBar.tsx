'use client';

import { Truck } from 'lucide-react';

export function AnnouncementBar({ lang }: { lang: 'es' | 'en' }) {
  return (
    <div className="bg-gradient-to-r from-brand-dark-surface via-brand-cyan-dark/40 to-brand-dark-surface border-b border-brand-cyan/20 text-xs py-2 px-4 text-slate-200 flex items-center justify-between">
      <div className="container mx-auto flex items-center justify-center gap-3 text-center">
        <span className="inline-flex items-center gap-1.5 font-semibold text-brand-cyan">
          <Truck className="w-3.5 h-3.5" />
          {lang === 'es' ? 'ENVÍO GRATIS a Puerto Rico y EE.UU. desde $50' : 'FREE SHIPPING to PR & USA on orders of $50 or more'}
        </span>
      </div>
    </div>
  );
}
