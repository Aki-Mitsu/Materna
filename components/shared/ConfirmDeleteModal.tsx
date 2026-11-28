'use client';

import React from 'react';
import { Trash2, X } from 'lucide-react';
import { ModalPortal } from './ModalPortal';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title?: string;
  itemLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  isOpen,
  title = 'Delete History Entry?',
  itemLabel,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        onClick={onCancel}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-xs p-3 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="bg-white rounded-3xl max-w-xs sm:max-w-sm w-full p-5 sm:p-6 border border-[#ECE0EC] shadow-2xl space-y-4 animate-in zoom-in-95 duration-150"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#FDE8EC] text-[#9E2A3A] flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 id="confirm-delete-title" className="font-serif font-bold text-base sm:text-lg text-[#2A162B] leading-tight">
                  {title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel deletion"
              className="w-7 h-7 rounded-full bg-[#FAF4F9] hover:bg-[#F3E7F2] text-[#6B466D] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#6E5070] leading-relaxed">
            {itemLabel ? (
              <>
                Are you sure you want to remove <strong className="text-[#2A162B]">{itemLabel}</strong> from your history? This cannot be undone.
              </>
            ) : (
              'Are you sure you want to remove this entry from your history? This cannot be undone.'
            )}
          </p>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-full bg-[#F5EAF3] hover:bg-[#EBDCE9] text-[#5C3E60] font-bold text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="flex-1 py-2.5 rounded-full bg-[#9E2A3A] hover:bg-[#82202E] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
