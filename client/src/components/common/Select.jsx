import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

/**
 * CustomSelect / Select Component
 *
 * A modern, accessible custom dropdown component with:
 * - Keyboard navigation (Escape, Enter, Arrows)
 * - Click-outside dismissal
 * - Smooth animated chevron & floating options menu
 * - Optional built-in search filter for large option lists
 * - Support for icons, subtext, badges, and disabled options
 * - Support for both `options` prop and children `<option>` elements
 */
export function Select({
  options: rawOptions,
  value,
  onChange,
  placeholder = 'Select an option...',
  disabled = false,
  searchable,
  size = 'md', // sm, md, lg
  icon: Icon,
  label,
  error,
  className = '',
  menuClassName = '',
  name,
  id,
  required = false,
  children
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  // Normalize options from either options prop or children `<option>` elements
  const options = useMemo(() => {
    if (Array.isArray(rawOptions) && rawOptions.length > 0) {
      return rawOptions.map((opt) => {
        if (opt && typeof opt === 'object') {
          return {
            value: opt.value !== undefined ? opt.value : opt.id || opt.name,
            label: opt.label !== undefined ? opt.label : opt.name || String(opt.value),
            subtext: opt.subtext || null,
            badge: opt.badge || null,
            icon: opt.icon || null,
            disabled: Boolean(opt.disabled)
          };
        }
        return {
          value: opt,
          label: String(opt),
          subtext: null,
          badge: null,
          icon: null,
          disabled: false
        };
      });
    }

    // Parse JSX children <option> elements if provided
    if (children) {
      const parsed = [];
      React.Children.forEach(children, (child) => {
        if (React.isValidElement(child) && child.type === 'option') {
          parsed.push({
            value: child.props.value !== undefined ? child.props.value : child.props.children,
            label: child.props.children,
            subtext: child.props['data-subtext'] || null,
            badge: child.props['data-badge'] || null,
            icon: null,
            disabled: Boolean(child.props.disabled)
          });
        }
      });
      if (parsed.length > 0) return parsed;
    }

    return [];
  }, [rawOptions, children]);

  // Determine if search should be enabled (auto-enable if > 7 options unless explicitly false)
  const isSearchEnabled = searchable !== undefined ? searchable : options.length > 7;

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter((opt) =>
      String(opt.label || '').toLowerCase().includes(q) ||
      String(opt.subtext || '').toLowerCase().includes(q) ||
      String(opt.value || '').toLowerCase().includes(q)
    );
  }, [options, searchQuery]);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    return options.find((opt) => String(opt.value) === String(value)) || null;
  }, [options, value]);

  // State for dynamic dropdown positioning (open upwards if near bottom of screen/modal)
  const [dropdownPosition, setDropdownPosition] = useState('bottom');

  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < 260 && spaceAbove > 260) {
        setDropdownPosition('top');
      } else {
        setDropdownPosition('bottom');
      }
    }
  }, [isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('touchstart', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isOpen]);

  // Focus search input when menu opens
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setHighlightedIndex(-1);
      if (isSearchEnabled && searchInputRef.current) {
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
    }
  }, [isOpen, isSearchEnabled]);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = prev < filteredOptions.length - 1 ? prev + 1 : 0;
        scrollIntoView(next);
        return next;
      });
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = prev > 0 ? prev - 1 : filteredOptions.length - 1;
        scrollIntoView(next);
        return next;
      });
      return;
    }

    if (e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target && !target.disabled) {
        selectValue(target.value);
      }
    }
  };

  const scrollIntoView = (index) => {
    if (!listRef.current) return;
    const item = listRef.current.children[index];
    if (item) {
      item.scrollIntoView({ block: 'nearest' });
    }
  };

  const selectValue = (val) => {
    if (onChange) {
      // Fire simulated event for dual compatibility with both onChange(val) and onChange(e => e.target.value)
      let dualVal = val;
      if (typeof val === 'string') {
        dualVal = new String(val);
        dualVal.target = { name: name || id || '', value: val };
      } else if (typeof val === 'number') {
        dualVal = new Number(val);
        dualVal.target = { name: name || id || '', value: val };
      }
      const syntheticEvent = {
        target: { name: name || id || '', value: val },
        currentTarget: { name: name || id || '', value: val }
      };
      onChange(dualVal, syntheticEvent);
    }
    setIsOpen(false);
  };

  const sizeClasses = {
    sm: 'py-1.5 px-3 text-xs rounded-xl min-h-[34px]',
    md: 'py-2 px-3.5 text-sm rounded-xl min-h-[40px]',
    lg: 'py-2.5 px-4 text-base rounded-2xl min-h-[46px]'
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  return (
    <div className={`relative w-full text-left ${isOpen ? 'z-50' : 'z-auto'} ${className}`} ref={containerRef}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-bold text-slate-700 mb-1.5"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        id={id}
        name={name}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2.5 bg-slate-50 hover:bg-slate-100/70 border transition-all text-left outline-none cursor-pointer ${
          sizeClasses[size] || sizeClasses.md
        } ${
          isOpen
            ? 'border-lime-500 ring-2 ring-lime-500/20 bg-white'
            : error
            ? 'border-rose-400 bg-rose-50/20'
            : 'border-slate-200'
        } ${
          disabled ? 'opacity-60 cursor-not-allowed bg-slate-100' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {Icon && (
            <Icon className={`${iconSizes[size] || 'w-4 h-4'} text-slate-400 shrink-0`} />
          )}

          {selectedOption?.icon && (
            <selectedOption.icon className={`${iconSizes[size] || 'w-4 h-4'} text-slate-500 shrink-0`} />
          )}

          {selectedOption ? (
            <div className="min-w-0 flex-1 truncate flex items-center gap-2">
              <span className="font-semibold text-slate-900 truncate">
                {selectedOption.label}
              </span>
              {selectedOption.badge && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-lime-100 text-lime-800 rounded-md shrink-0">
                  {selectedOption.badge}
                </span>
              )}
            </div>
          ) : (value !== undefined && value !== null && value !== '') ? (
            <div className="min-w-0 flex-1 truncate flex items-center gap-2">
              <span className="font-semibold text-slate-900 truncate">
                {String(value)}
              </span>
            </div>
          ) : (
            <span className="text-slate-400 font-medium truncate">
              {placeholder}
            </span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-lime-600' : ''
          }`}
        />
      </button>

      {/* Floating Options Dropdown Menu */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            dropdownPosition === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${menuClassName}`}
          role="listbox"
        >
          {/* Optional Search Bar */}
          {isSearchEnabled && (
            <div className="p-2 border-b border-slate-100 bg-slate-50/80">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Filter options..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium text-slate-800"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 rounded-full"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div
            ref={listRef}
            className="max-h-60 overflow-y-auto p-1.5 space-y-0.5 overscroll-contain"
          >
            {filteredOptions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 font-medium">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = String(opt.value) === String(value);
                const isHighlighted = highlightedIndex === index;

                return (
                  <button
                    key={`${opt.value}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => !opt.disabled && selectValue(opt.value)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                      opt.disabled
                        ? 'opacity-40 cursor-not-allowed bg-slate-50'
                        : isSelected
                        ? 'bg-lime-50 text-lime-900 font-bold border border-lime-200/80 shadow-2xs'
                        : isHighlighted
                        ? 'bg-slate-100/90 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {opt.icon && (
                        <opt.icon className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate flex items-center gap-1.5">
                          <span className={isSelected ? 'text-lime-950 font-bold' : 'text-slate-900 font-semibold'}>
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span className="px-1.5 py-0.2 text-[10px] font-bold bg-slate-100 text-slate-600 rounded-md shrink-0">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.subtext && (
                          <div className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                            {opt.subtext}
                          </div>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <div className="w-4 h-4 rounded-full bg-lime-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-1 text-xs text-rose-500 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

// Alias export as CustomSelect for clarity
export const CustomSelect = Select;
