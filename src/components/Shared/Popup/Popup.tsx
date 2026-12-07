import React, { useRef } from 'react';
import crossImage from '@/assets/icons/cross-icon.svg';
import { useBodyScrollLock, useOutsideClick } from '@/hooks';
import { PopupProps } from './types/popup.types';

const Popup: React.FC<PopupProps> = ({ title, body, isOpen, onClose, imageUrl, isImage = false, children }) => {
  const popupRef = useRef<HTMLDivElement>(null);

  useOutsideClick<HTMLDivElement>(popupRef, () => {
    return onClose();
  });

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" aria-hidden={!children}>
      <div
        ref={popupRef}
        className={`${isImage ? 'max-w-[1280px]' : 'max-w-[768px]'} relative max-h-full w-full overflow-auto rounded-lg bg-white p-0.5`}
      >
        <img
          aria-hidden
          src={crossImage}
          alt="Close"
          className="absolute top-1 right-1 z-20 h-10 w-10 cursor-pointer"
          onClick={onClose}
        />
        {!isImage && (
          <div>
            <h2 className="border-imos-grey border-b-2 py-4 text-center text-xl font-bold">{title}</h2>
            <div>{body && body()}</div>
          </div>
        )}
        {isImage && (
          <div className="relative">
            <img src={imageUrl} alt="Popup" className="h-auto w-full" />
            {children}
          </div>
        )}
      </div>
    </div>
  );
};

export default Popup;
