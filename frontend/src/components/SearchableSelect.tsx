'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Check, ChevronDown, X } from 'lucide-react';

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
}

export default function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  icon,
  disabled = false,
  searchPlaceholder = 'Cari institusi...',
  emptyText = 'Belum ada institusi tersedia.',
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const openDropdown = () => {
    setQuery('');
    setActiveIndex(0);
    setOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  // Klik di luar -> tutup
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Scroll opsi aktif ke tampilan saat navigasi keyboard
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filtered[activeIndex];
      if (opt) choose(opt.value);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        {icon && (
          <span className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none flex">
            {icon}
          </span>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          onKeyDown={(e) => {
            if ((e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') && !open) {
              e.preventDefault();
              openDropdown();
            }
          }}
          className={`w-full bg-white border-[1.5px] rounded-[14px] pl-[46px] pr-10 py-3.5 text-[14.5px] text-left outline-none transition-all ${
            open
              ? 'border-blue-600 ring-4 ring-blue-600/10'
              : 'border-slate-200 hover:border-slate-300'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span
            className={`truncate block ${
              selected ? 'font-semibold text-slate-900' : 'font-medium text-slate-400'
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </button>
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {selected && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Hapus pilihan institusi"
              onClick={(e) => {
                e.stopPropagation();
                choose('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  choose('');
                }
              }}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={15} />
            </span>
          )}
          <ChevronDown
            size={17}
            className={`text-slate-400 pointer-events-none transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </div>

      {open && (
        <div className="absolute z-50 mt-2 w-full bg-white border-[1.5px] border-slate-200 rounded-[14px] shadow-[0_16px_40px_rgba(15,23,42,0.14)] overflow-hidden ss-drop-in">
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onSearchKey}
                placeholder={searchPlaceholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-[10px] pl-9 pr-3 py-2.5 text-[13.5px] font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
              />
            </div>
          </div>
          <div ref={listRef} className="max-h-56 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] font-medium text-slate-400">
                {query ? `Tidak ada hasil untuk "${query}"` : emptyText}
              </p>
            ) : (
              filtered.map((opt, idx) => {
                const isSel = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-idx={idx}
                    onClick={() => choose(opt.value)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left text-[13.5px] transition-colors cursor-pointer ${
                      isActive ? 'bg-blue-50' : ''
                    } ${isSel ? 'text-blue-700 font-bold' : 'text-slate-700 font-medium'}`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSel && <Check size={16} className="shrink-0 text-blue-600" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
      <style>{`@keyframes ssDropIn { from { opacity: 0; transform: translateY(-6px) scale(.99); } to { opacity: 1; transform: none; } } .ss-drop-in { animation: ssDropIn .16s ease-out; }`}</style>
    </div>
  );
}
