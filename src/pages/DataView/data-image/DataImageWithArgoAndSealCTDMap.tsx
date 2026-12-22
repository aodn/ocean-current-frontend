import React, { useCallback, useRef, useState } from 'react';
import { Dayjs } from 'dayjs';
import { calculateImageScales } from '@/utils/general-utils/general';
import ErrorImage from '@/components/Shared/ErrorImage/ErrorImage';
import { ProductID } from '@/types/product';
import { useSealCtdMapTags } from '@/services/hooks';
import { ArgoDepths } from '@/constants/argo';
import { DateFormat } from '@/types/date';
import { useMediaQuery, useResizeObserver } from '@/hooks';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { LinearProgress } from '@/components/Shared';
import { cn } from '@/utils/classname-util/cn';

type Marker = {
  x: number;
  y: number;
  label: string;
  href: string;
};

// The local Tracks images are not drawn to exactly the same scale as their tag coordinates.
// These values were fitted to isolated markers on images from many dates.
const LOCAL_TAG_X_OFFSET = -1.4;
const LOCAL_TAG_Y_FITS: Record<string, { scale: number; offset: number }> = {
  NSW: { scale: 0.966, offset: -261.1 },
  GAB: { scale: 0.988, offset: -276.7 },
};

type DataImageWithArgoAndSealCTDMapProps = {
  src: string;
  productId: ProductID;
  regionCode: string;
  date: Dayjs;
};

const DataImageWithArgoAndSealCTDMap: React.FC<DataImageWithArgoAndSealCTDMapProps> = ({
  src,
  productId,
  regionCode,
  date,
}) => {
  const formattedDate = date.format(DateFormat.DAY);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const { data: tags } = useSealCtdMapTags(regionCode, date);
  const [size, setSize] = useState<{
    src: string;
    width: number;
    height: number;
    naturalWidth: number;
    naturalHeight: number;
  }>();
  const [imgErrorSrc, setImgErrorSrc] = useState<string | null>(null);
  const imgLoadError = imgErrorSrc === src;
  const isProductImageLoading = useProductStore((state) => state.isProductImageLoading);

  const measureImage = useCallback(() => {
    if (!imgRef.current?.naturalWidth) return;
    const { naturalWidth, naturalHeight, width, height } = imgRef.current;
    setSize({ src, naturalWidth, naturalHeight, width, height });
  }, [src]);

  useResizeObserver(imgRef, measureImage, 0);

  const radius = useMediaQuery('(pointer: coarse)') ? 12 : 8;
  const markers: Marker[] = [];
  if (tags && size?.src === src) {
    const { naturalWidth, naturalHeight, width, height } = size;
    const { scaleX, scaleY } = calculateImageScales(naturalWidth, naturalHeight, width, height);
    // object-contain centres the bitmap and scales both axes by the smaller ratio.
    const scale = Math.min(scaleX, scaleY);
    const localFit = LOCAL_TAG_Y_FITS[regionCode === 'GAB-Seal' ? 'GAB' : regionCode];
    // Offsets from the bitmap centre in source pixels, with positive y pointing up.
    const getCentreOffset = ([x, y]: number[]) => {
      // One POLAR tag unit spans ~407.5 pixels and the pole is 16 pixels above centre.
      if (regionCode === 'POLAR') return { dx: x * 407.5, dy: y * 407.5 + 16 };
      // Local tags use pixels from the bottom left.
      if (localFit) {
        return { dx: x - naturalWidth / 2 + LOCAL_TAG_X_OFFSET, dy: y * localFit.scale + localFit.offset };
      }
      return { dx: x - naturalWidth / 2, dy: y - naturalHeight / 2 };
    };
    const projectMarker = (coords: number[]) => {
      const { dx, dy } = getCentreOffset(coords);
      return { x: Math.round(width / 2 + dx * scale), y: Math.round(height / 2 - dy * scale) };
    };

    for (const item of tags.argoTags) {
      markers.push({
        ...projectMarker(item.coords),
        label: `Argo wmoId ${item.wmoId}`,
        href: `/product/argo?wmoid=${item.wmoId}&cycle=${item.cycle}&depth=${ArgoDepths['2000M']}&date=${formattedDate}`,
      });
    }
    for (const item of tags.sealTags) {
      markers.push({
        ...projectMarker(item.coords),
        label: `Seal tag ${item.name}`,
        href: `/product/seal-ctd-tags/10days?sealId=${item.name}&region=${regionCode}&date=${formattedDate}`,
      });
    }
  }

  // Overlapping image-map circles send clicks to the first area in DOM order.
  const nearestMarker = (event: React.MouseEvent, target: Marker) => {
    const bounds = imgRef.current?.getBoundingClientRect();
    if (!bounds) return target;

    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    let nearest = target;
    let distance = Math.hypot(target.x - x, target.y - y);
    for (const marker of markers) {
      const candidate = Math.hypot(marker.x - x, marker.y - y);
      if (candidate < distance) {
        nearest = marker;
        distance = candidate;
      }
    }
    return nearest;
  };

  const openMarker = (marker: Marker) => {
    window.open(marker.href, '_blank', 'noopener,noreferrer');
  };

  if (imgLoadError) {
    return <ErrorImage productId={productId} date={date} />;
  }

  return (
    <div className="relative inline-block h-full w-full bg-white">
      {isProductImageLoading ? (
        <LinearProgress className="absolute top-0 right-0 left-0" />
      ) : (
        <div className="h-1 w-full" />
      )}
      <div className={cn('relative inline-block h-full w-full')}>
        <img
          key={src}
          ref={imgRef}
          onLoad={() => {
            setIsProductImageLoading(false);
            measureImage();
          }}
          src={src}
          alt={`Argo and Seal locations in ${regionCode}`}
          useMap="#argo-and-seal-tag-map"
          className="max-h-[80vh] w-full object-contain select-none"
          onError={() => {
            setIsProductImageLoading(false);
            setImgErrorSrc(src);
          }}
        />
        <map name="argo-and-seal-tag-map">
          {markers.map((marker) => (
            <area
              key={marker.href}
              shape="circle"
              coords={`${marker.x},${marker.y},${radius}`}
              alt={marker.label}
              title={marker.label}
              onPointerMove={(event) => {
                if (event.pointerType === 'touch') return;
                const label = nearestMarker(event, marker).label;
                if (event.currentTarget.title !== label) event.currentTarget.title = label;
              }}
              onPointerLeave={(event) => {
                event.currentTarget.title = marker.label;
              }}
              onClick={(event) => openMarker(event.detail === 0 ? marker : nearestMarker(event, marker))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openMarker(marker);
                }
              }}
              tabIndex={0}
              role="link"
              className="cursor-pointer"
            />
          ))}
        </map>
      </div>
    </div>
  );
};

export default DataImageWithArgoAndSealCTDMap;
