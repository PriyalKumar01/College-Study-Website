import React, { useState } from 'react';
import { ChevronDown, ChevronUp, X, Info } from 'lucide-react';

interface CollapsibleInstructionsBoxProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  defaultOpen?: boolean;
}

/**
 * Keeps branch/semester instructions collapsed by default so the page stays compact,
 * with a clean toggle bar and an explicit Close button when expanded.
 */
export const CollapsibleInstructionsBox: React.FC<CollapsibleInstructionsBoxProps> = ({
  title = 'Important Instructions',
  children,
  className = '',
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`w-full flex items-center justify-between gap-3 border-l-4 border-primary pl-4 pr-3 py-2 bg-primary/5 hover:bg-primary/10 dark:bg-primary/10 dark:hover:bg-primary/15 rounded-r-xl transition-colors text-left cursor-pointer ${className}`}
      >
        <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground min-w-0 truncate">
          <Info className="h-4 w-4 text-primary shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary shrink-0">
          Show <ChevronDown className="h-3.5 w-3.5" />
        </span>
      </button>
    );
  }

  return (
    <div
      className={`relative border-l-4 border-primary pl-4 sm:pl-6 pr-3 sm:pr-5 py-3.5 sm:py-4 bg-primary/5 dark:bg-primary/10 rounded-r-xl ${className}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen(false)}
        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-background/80 border border-border/60 transition-colors cursor-pointer"
        title="Close instructions"
      >
        <X className="h-3.5 w-3.5" />
        <span>Close</span>
      </button>
      <div className="pr-16">{children}</div>
    </div>
  );
};

export default CollapsibleInstructionsBox;
