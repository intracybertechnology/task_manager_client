import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

// The shared dialog: a dimmed backdrop and a centred card. The card itself is
// drawn by whoever uses this, so each dialog controls its own shape.
//
// `sheetOnMobile`: on phones, pin the dialog to the bottom edge (a "bottom
// sheet") instead of floating a card in the middle of the screen. It is opt-in,
// so the other dialogs keep their centred card. On screens from the `sm`
// breakpoint up, this makes no difference.
export function Modal({ open, onOpenChange, children, sheetOnMobile = false }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/50" />
        <DialogPrimitive.Content
          className={
            sheetOnMobile
              ? // Phones: flush to the bottom, full width. Wider screens: centred, as usual.
                'fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 focus:outline-none'
              : 'fixed inset-0 z-50 flex items-center justify-center p-4 focus:outline-none'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
        >
          <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
