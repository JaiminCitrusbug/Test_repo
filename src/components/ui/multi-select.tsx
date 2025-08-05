import React, { useState, useRef, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { X, Plus, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MultiSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  closeOnSelect?: boolean;
}

const MultiSelect: React.FC<MultiSelectProps> = ({
  value,
  onValueChange,
  options,
  placeholder = "Select or type locations...",
  disabled = false,
  className,
  closeOnSelect = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const lastValueRef = useRef<string>('');

  // Parse comma-separated value into array
  useEffect(() => {
    const currentValue = value || '';
    if (currentValue !== lastValueRef.current) {
      lastValueRef.current = currentValue;
      if (currentValue && typeof currentValue === 'string') {
        const items = currentValue.split(',').map(item => item.trim()).filter(item => item);
        setSelectedItems(items);
      } else {
        setSelectedItems([]);
      }
    }
  }, [value]);

  // Update parent value when selectedItems change
  const updateParentValue = (items: string[]) => {
    const newValue = items.join(', ');
    if (newValue !== lastValueRef.current) {
      lastValueRef.current = newValue;
      onValueChange(newValue);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const addItem = (item: string) => {
    const trimmedItem = item.trim();
    if (trimmedItem && !selectedItems.includes(trimmedItem)) {
      const newItems = [...selectedItems, trimmedItem];
      setSelectedItems(newItems);
      updateParentValue(newItems);
    }
    setInputValue('');
  };

  const removeItem = (itemToRemove: string) => {
    const newItems = selectedItems.filter(item => item !== itemToRemove);
    setSelectedItems(newItems);
    updateParentValue(newItems);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (inputValue.trim()) {
        addItem(inputValue);
      }
    } else if (e.key === 'Backspace' && !inputValue && selectedItems.length > 0) {
      removeItem(selectedItems[selectedItems.length - 1]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleOptionClick = (option: string) => {
    addItem(option);
    if (closeOnSelect) {
      setIsOpen(false);
    }
  };

  const filteredOptions = options.filter(option => 
    !selectedItems.includes(option) && 
    option.toLowerCase().includes(inputValue.toLowerCase())
  );

  return (
    <div className={cn("relative", className)} ref={dropdownRef}>
      <div className="min-h-12 border border-gray-200 rounded-xl bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all duration-200">
        <div className="flex flex-wrap gap-2 p-2">
          {selectedItems.map((item, index) => (
            <Badge
              key={`${item}-${index}`}
              variant="secondary"
              className="bg-blue-100 text-blue-800 hover:bg-blue-200 px-2 py-1 rounded-lg flex items-center gap-1"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  removeItem(item);
                }}
                className="ml-1 hover:text-blue-600 focus:outline-none"
                disabled={disabled}
                aria-label={`Remove ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleInputKeyDown}
            onFocus={() => setIsOpen(true)}
            placeholder={selectedItems.length === 0 ? placeholder : "Add more locations..."}
            className="flex-1 min-w-0 border-0 focus:ring-0 focus:border-0 p-0 text-sm"
            disabled={disabled}
          />
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded"
          disabled={disabled}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
          {inputValue.trim() && !options.includes(inputValue.trim()) && (
            <div className="p-2 border-b border-gray-100">
              <Button
                type="button"
                variant="ghost" 
                size="sm"
                className="w-full justify-start text-sm"
                onClick={() => addItem(inputValue)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add "{inputValue.trim()}"
              </Button>
            </div>
          )}
          
          {filteredOptions.length > 0 && (
            <div className="p-1">
              {filteredOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleOptionClick(option)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {option.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </button>
              ))}
            </div>
          )}
          
          {filteredOptions.length === 0 && !inputValue.trim() && (
            <div className="p-3 text-sm text-gray-500 text-center">
              No options available
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MultiSelect; 