export interface PopupProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string;
  isImage?: boolean;
  title?: string;
  body?: () => JSX.Element;
  /** Drawn over the image when `isImage` is set, e.g. clickable areas. */
  children?: React.ReactNode;
}
