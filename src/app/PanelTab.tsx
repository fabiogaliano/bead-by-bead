import { motion, type Transition } from 'framer-motion';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * What a panel leaves behind when it is folded away: flush to the edge and half
 * a card wide, enough to read as the panel tucked under the frame rather than
 * as a new control. The chevron points the way the panel would come back from.
 */
export function PanelTab({ side, label, transition, onClick }: {
  side: 'left' | 'right';
  label: string;
  transition: Transition;
  onClick: () => void;
}) {
  const away = side === 'left' ? '-100%' : '100%';
  const Chevron = side === 'left' ? ChevronsRight : ChevronsLeft;

  return (
    // The slide is on this wrapper rather than on the button, and the wrapper
    // keeps its own rounded clip: Safari stops clipping a backdrop filter to its
    // border radius once the element carrying it is transformed, which had the
    // tab wearing a lightened square on the phone. The fill is opaque now for
    // the same reason the panel it belongs to is, which settles it twice over.
    <motion.div
      initial={{ x: away }}
      animate={{ x: 0 }}
      exit={{ x: away }}
      transition={transition}
      className={cn(
        'pointer-events-auto absolute top-24 overflow-hidden',
        side === 'left' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'
      )}
    >
      <button
        aria-label={label}
        onClick={onClick}
        className={cn(
          'grid h-10 w-8 place-items-center bg-card text-muted-foreground ring-1 ring-foreground/10 transition-colors duration-150 hover:text-foreground',
          side === 'left' ? 'rounded-r-full' : 'rounded-l-full'
        )}
      >
        <Chevron className="size-4" />
      </button>
    </motion.div>
  );
}
