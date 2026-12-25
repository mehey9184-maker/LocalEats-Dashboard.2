import React from "react";
import { X } from "lucide-react";

interface AIMenuScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedShopId: number | null;
  onRefreshMenu?: () => void;
  supabase: unknown;
  defaultCategories: string[];
}

// This legacy component has no ordinary navigation entry. Keep it fail-closed
// if mounted in the future: no image capture, private AI credential, model prompt,
// offline submission or direct write. Manual menu editing remains in Menu.
export default function AIMenuScannerModal({isOpen,onClose}: AIMenuScannerModalProps) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-label="Menu scanner unavailable"
        className="w-full max-w-md bg-surface-container rounded-3xl shadow-2xl p-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-extrabold text-on-surface">Menu scanner unavailable</h3>
          <button type="button" className="h-11 w-11 flex items-center justify-center rounded-xl"
            onClick={onClose} aria-label="Close menu scanner"><X size={20} /></button>
        </div>
        <p className="mt-2 text-sm text-on-surface-variant">
          AI scanning is not available during the pickup pilot. Use the manual menu editor in the Menu tab to add or edit dishes.
        </p>
      </section>
    </div>
  );
}
