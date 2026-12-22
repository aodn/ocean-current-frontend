import React, { useCallback, useRef, useState } from 'react';
import { Dayjs } from 'dayjs';
import { calculateImageScales } from '@/utils/general-utils/general';
import ErrorImage from '@/components/Shared/ErrorImage/ErrorImage';
import { ProductID } from '@/types/product';
import { useArgoProfilesByDate, useSealCtdMapTags } from '@/services/hooks';
import { ArgoDepths } from '@/constants/argo';
import { DateFormat } from '@/types/date';
import { useMediaQuery, useResizeObserver } from '@/hooks';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { LinearProgress } from '@/components/Shared';
import { cn } from '@/utils/classname-util/cn';

type Marker = {
  type: 'argo' | 'seal';
  x: number;
  y: number;
  label: string;
  href: string | undefined;
};

// The local Tracks images are not drawn to exactly the same scale as their tag coordinates.
// These values were fitted to isolated markers on images from many dates.
const LOCAL_TAG_X_OFFSET = -1.4;
const LOCAL_TAG_Y_FITS: Record<string, { scale: number; offset: number }> = {
  NSW: { scale: 0.966, offset: -261.1 },
  GAB: { scale: 0.988, offset: -276.7 },
};

// Radius of the coloured part of a seal dot, in source pixels.
const SEAL_DOT_RADIUS = 4;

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
  const profiles = useArgoProfilesByDate(date, { enabled: !!tags?.argoTags.length });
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
  let sealDotRadius = 0;
  if (tags && size?.src === src) {
    const { naturalWidth, naturalHeight, width, height } = size;
    const { scaleX, scaleY } = calculateImageScales(naturalWidth, naturalHeight, width, height);
    // object-contain centres the bitmap and scales both axes by the smaller ratio.
    const scale = Math.min(scaleX, scaleY);
    sealDotRadius = SEAL_DOT_RADIUS * scale;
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

    // The index supplies the figure identifiers, while Tracks supplies the positions.
    const profileLinks = new Map<string, string>();
    if (profiles.isSuccess) {
      for (const { worldMeteorologicalOrgId: id, cycle, depth, date: day } of profiles.data) {
        if (day !== formattedDate || depth !== ArgoDepths['2000M']) continue;
        if (!/^\d+$/.test(id) || !/^\d+$/.test(cycle)) continue;
        profileLinks.set(
          `${Number(id)}:${Number(cycle)}`,
          `/product/argo?wmoid=${id}&cycle=${cycle}&depth=${depth}&date=${day}`,
        );
      }
    }

    // Keep unlinked dot centres for hit testing so a nearby link cannot capture their taps.
    for (const item of tags.argoTags) {
      markers.push({
        type: 'argo',
        ...projectMarker(item.coords),
        label: `Argo wmoId ${item.wmoId}`,
        href: profileLinks.get(`${item.wmoId}:${item.cycle}`),
      });
    }
    for (const item of tags.sealTags) {
      markers.push({
        type: 'seal',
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
    let coveringSeal: Marker | undefined;
    let sealDistance = sealDotRadius;
    for (const marker of markers) {
      const candidate = Math.hypot(marker.x - x, marker.y - y);
      if (candidate < distance) {
        nearest = marker;
        distance = candidate;
      }
      if (marker.type === 'seal' && candidate <= sealDistance) {
        coveringSeal = marker;
        sealDistance = candidate;
      }
    }
    // Seals are drawn over floats, so an unlinked float must not block a visible seal dot.
    return nearest.href ? nearest : (coveringSeal ?? nearest);
  };

  const openMarker = (marker: Marker) => {
    if (marker.href) window.open(marker.href, '_blank', 'noopener,noreferrer');
  };

  const linkedMarkers = markers.filter((marker) => marker.href);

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
          {linkedMarkers.map((marker) => (
            <area
              key={marker.href}
              shape="circle"
              coords={`${marker.x},${marker.y},${radius}`}
              alt={marker.label}
              title={marker.label}
              onPointerMove={(event) => {
                if (event.pointerType === 'touch') return;
                const nearest = nearestMarker(event, marker);
                const label = nearest.href ? nearest.label : '';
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
