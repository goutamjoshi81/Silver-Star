import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Search, ChevronDown, Check, X, Building2, User, MapPin } from 'lucide-react'

export interface SearchableOption {
  value: string
  label: string
  sublabel?: string
  badge?: string
  photo?: string | null
  icon?: React.ReactNode
  disabled?: boolean
}

export interface SearchableSelectProps {
  value: string
  onChange: (value: string) => void
  options: SearchableOption[]
  placeholder?: string
  searchPlaceholder?: string
  label?: string
  required?: boolean
  disabled?: boolean
  className?: string
  buttonClassName?: string
  emptyMessage?: string
  allowClear?: boolean
}

export default function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  searchPlaceholder = 'Type to search...',
  label,
  required = false,
  disabled = false,
  className = '',
  buttonClassName = '',
  emptyMessage = 'No matching options found',
  allowClear = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Find currently selected option
  const selectedOption = useMemo(() => {
    return options.find(opt => String(opt.value) === String(value))
  }, [options, value])

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return options
    return options.filter(opt => {
      const matchLabel = opt.label.toLowerCase().includes(q)
      const matchSub = opt.sublabel ? opt.sublabel.toLowerCase().includes(q) : false
      const matchBadge = opt.badge ? opt.badge.toLowerCase().includes(q) : false
      const matchVal = String(opt.value).toLowerCase().includes(q)
      return matchLabel || matchSub || matchBadge || matchVal
    })
  }, [options, searchTerm])

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
        setSearchTerm('')
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Focus search input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
    }
  }, [isOpen])

  // Handle keyboard events
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false)
      setSearchTerm('')
    } else if (e.key === 'Enter' && isOpen && filteredOptions.length > 0) {
      e.preventDefault()
      onChange(filteredOptions[0].value)
      setIsOpen(false)
      setSearchTerm('')
    }
  }

  const handleSelect = (val: string) => {
    onChange(val)
    setIsOpen(false)
    setSearchTerm('')
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
  }

  return (
    <div className={`relative ${className}`} ref={containerRef} onKeyDown={handleKeyDown}>
      {label && (
        <label className="block text-xs font-semibold text-gray-700 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      {/* Main Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full text-left bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs flex items-center justify-between gap-2 shadow-xs transition-all outline-none focus:ring-2 focus:ring-[#202B75] ${
          isOpen ? 'ring-2 ring-[#202B75] border-transparent' : 'hover:border-gray-300'
        } ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'cursor-pointer'} ${buttonClassName}`}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {selectedOption ? (
            <div className="flex items-center gap-2 truncate">
              {selectedOption.photo ? (
                <img
                  src={selectedOption.photo}
                  alt={selectedOption.label}
                  className="w-5 h-5 rounded-full object-cover flex-shrink-0"
                />
              ) : selectedOption.icon ? (
                <span className="flex-shrink-0 text-[#202B75]">{selectedOption.icon}</span>
              ) : null}
              <span className="font-semibold text-gray-900 truncate">
                {selectedOption.label}
              </span>
              {selectedOption.sublabel && (
                <span className="text-[11px] text-gray-400 truncate hidden sm:inline">
                  — {selectedOption.sublabel}
                </span>
              )}
            </div>
          ) : (
            <span className="text-gray-400 font-medium truncate">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {allowClear && selectedOption && !disabled && (
            <span
              onClick={handleClear}
              className="p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 cursor-pointer"
              title="Clear selection"
            >
              <X size={12} />
            </span>
          )}
          <ChevronDown
            size={14}
            className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {/* Floating Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 min-w-[280px]">
          {/* Search Input Bar */}
          <div className="p-2 border-b border-gray-100 bg-gray-50/70">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-white border border-gray-200 rounded-lg pl-8 pr-7 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#202B75] focus:border-transparent"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-2 text-gray-400 hover:text-gray-600 p-0.5"
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] text-gray-400">
              <span>{filteredOptions.length} available</span>
              {searchTerm && <span>Filtering: "{searchTerm}"</span>}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-gray-50 p-1">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value)
                return (
                  <div
                    key={opt.value}
                    onClick={() => !opt.disabled && handleSelect(opt.value)}
                    className={`px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/80 text-[#202B75] font-bold'
                        : opt.disabled
                        ? 'opacity-40 cursor-not-allowed bg-gray-50'
                        : 'hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {opt.photo ? (
                        <img
                          src={opt.photo}
                          alt={opt.label}
                          className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                        />
                      ) : opt.icon ? (
                        <span className="flex-shrink-0 text-gray-400">{opt.icon}</span>
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{opt.label}</span>
                          {opt.badge && (
                            <span className="text-[9px] px-1.5 py-0.2 bg-gray-100 text-gray-600 rounded-full font-medium">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.sublabel && (
                          <p className="text-[10px] text-gray-400 truncate mt-0.5">
                            {opt.sublabel}
                          </p>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <Check size={14} className="text-[#202B75] flex-shrink-0" />
                    )}
                  </div>
                )
              })
            ) : (
              <div className="p-4 text-center text-xs text-gray-400">
                <p>{emptyMessage}</p>
                {searchTerm && (
                  <p className="text-[10px] text-gray-400 mt-1">Try a different search keyword</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// =========================================================================
// CONVENIENCE WRAPPERS FOR CLIENTS & EMPLOYEES
// =========================================================================

export interface ClientSearchSelectProps {
  clients: any[]
  value: string
  onChange: (id: string) => void
  label?: string
  placeholder?: string
  searchPlaceholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  buttonClassName?: string
  includeAllOption?: boolean
  allOptionLabel?: string
  allowClear?: boolean
}

export function ClientSearchSelect({
  clients,
  value,
  onChange,
  label,
  placeholder = 'Select Corporate Client...',
  searchPlaceholder = 'Search client by name, contact, city...',
  required = false,
  disabled = false,
  className = '',
  buttonClassName = '',
  includeAllOption = false,
  allOptionLabel = 'All Corporate Clients',
  allowClear = false,
}: ClientSearchSelectProps) {
  const options = useMemo(() => {
    const list: SearchableOption[] = []
    if (includeAllOption) {
      list.push({
        value: 'All',
        label: allOptionLabel,
        sublabel: 'View across all client accounts',
        icon: <Building2 size={14} className="text-[#202B75]" />,
      })
    }
    clients.forEach(c => {
      const contactInfo = [c.contactPerson, c.phone, c.address].filter(Boolean).join(' • ')
      list.push({
        value: c.id,
        label: c.name,
        sublabel: contactInfo,
        badge: c.status,
        icon: <Building2 size={14} className="text-blue-600" />,
      })
    })
    return list
  }, [clients, includeAllOption, allOptionLabel])

  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      label={label}
      required={required}
      disabled={disabled}
      className={className}
      buttonClassName={buttonClassName}
      emptyMessage="No corporate clients found matching search"
      allowClear={allowClear}
    />
  )
}

export interface EmployeeSearchSelectProps {
  employees: any[]
  value: string
  onChange: (id: string) => void
  label?: string
  placeholder?: string
  searchPlaceholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  buttonClassName?: string
  includeAllOption?: boolean
  allOptionLabel?: string
  allowClear?: boolean
}

export function EmployeeSearchSelect({
  employees,
  value,
  onChange,
  label,
  placeholder = 'Select Employee / Officer...',
  searchPlaceholder = 'Search staff by name, employee code, phone...',
  required = false,
  disabled = false,
  className = '',
  buttonClassName = '',
  includeAllOption = false,
  allOptionLabel = 'All Officers / Employees',
  allowClear = false,
}: EmployeeSearchSelectProps) {
  const options = useMemo(() => {
    const list: SearchableOption[] = []
    if (includeAllOption) {
      list.push({
        value: 'all',
        label: allOptionLabel,
        sublabel: 'View across all officers',
        icon: <User size={14} className="text-[#202B75]" />,
      })
    }
    employees.forEach(e => {
      const roleInfo = [e.designation, e.department, e.phone ? `📞 ${e.phone}` : ''].filter(Boolean).join(' • ')
      list.push({
        value: e.id,
        label: `${e.name} (${e.employeeCode || e.id})`,
        sublabel: roleInfo,
        badge: e.status,
        photo: e.photo || null,
        icon: !e.photo ? <User size={14} className="text-indigo-600" /> : undefined,
      })
    })
    return list
  }, [employees, includeAllOption, allOptionLabel])

  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      label={label}
      required={required}
      disabled={disabled}
      className={className}
      buttonClassName={buttonClassName}
      emptyMessage="No employees or officers found matching search"
      allowClear={allowClear}
    />
  )
}

export interface SiteSearchSelectProps {
  sites: any[]
  value: string
  onChange: (id: string) => void
  label?: string
  placeholder?: string
  searchPlaceholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  buttonClassName?: string
  includeAllOption?: boolean
  allOptionLabel?: string
  allowClear?: boolean
}

export function SiteSearchSelect({
  sites,
  value,
  onChange,
  label,
  placeholder = 'Select Target Work Site...',
  searchPlaceholder = 'Search facility by name, address...',
  required = false,
  disabled = false,
  className = '',
  buttonClassName = '',
  includeAllOption = false,
  allOptionLabel = 'All Work Sites',
  allowClear = false,
}: SiteSearchSelectProps) {
  const options = useMemo(() => {
    const list: SearchableOption[] = []
    if (includeAllOption) {
      list.push({
        value: 'All',
        label: allOptionLabel,
        sublabel: 'View across all facility sites',
        icon: <MapPin size={14} className="text-[#202B75]" />,
      })
    }
    sites.forEach(s => {
      const siteDetails = [s.address, s.geofenceRadius ? `${s.geofenceRadius}m Geofence` : ''].filter(Boolean).join(' • ')
      list.push({
        value: s.id,
        label: s.name,
        sublabel: siteDetails,
        badge: s.status,
        icon: <MapPin size={14} className="text-emerald-600" />,
      })
    })
    return list
  }, [sites, includeAllOption, allOptionLabel])

  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      label={label}
      required={required}
      disabled={disabled}
      className={className}
      buttonClassName={buttonClassName}
      emptyMessage="No facility sites found matching search"
      allowClear={allowClear}
    />
  )
}
