import React, { useCallback, useRef, useState } from 'react';
import { Dayjs } from 'dayjs';
import { calculateImageScales } from '@/utils/general-utils/general';
import { ImageTagMapArea } from '@/types/argo';
import ErrorImage from '@/components/Shared/ErrorImage/ErrorImage';
import { MapImageAreas } from '@/types/dataImage';
import { ProductID } from '@/types/product';
import { useSealCtdMapTags } from '@/services/hooks';
import { ArgoDepths } from '@/constants/argo';
import { DateFormat } from '@/types/date';
import { useResizeObserver } from '@/hooks';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { LinearProgress } from '@/components/Shared';
import { cn } from '@/utils/classname-util/cn';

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

  const argoCoords: ImageTagMapArea[] = [];
  const sealCoords: MapImageAreas[] = [];
  if (tags && size?.src === src) {
    const { naturalWidth, naturalHeight, width, height } = size;
    const { scaleX, scaleY } = calculateImageScales(naturalWidth, naturalHeight, width, height);
    // object-contain centres the bitmap and scales both axes by the smaller ratio.
    const scale = Math.min(scaleX, scaleY);
    const projectMarker = ([x, y, radius]: number[]) => {
      // Offsets from the bitmap centre, with positive y pointing up.
      // NSW and GAB tags use pixels from the bottom left. On POLAR GIFs,
      // one tag unit spans ~407.5 pixels and the pole is 16 pixels above centre.
      const dx = regionCode === 'POLAR' ? x * 407.5 : x - naturalWidth / 2;
      const dy = regionCode === 'POLAR' ? y * 407.5 + 16 : y - naturalHeight / 2;
      return [Math.round(width / 2 + dx * scale), Math.round(height / 2 - dy * scale), radius];
    };

    for (const item of tags.argoTags) {
      argoCoords.push({
        ...item,
        coords: projectMarker(item.coords),
        href: `/product/argo?wmoid=${item.wmoId}&cycle=${item.cycle}&depth=${ArgoDepths['2000M']}&date=${formattedDate}`,
      });
    }
    for (const item of tags.sealTags) {
      sealCoords.push({
        ...item,
        coords: projectMarker(item.coords),
        href: `/product/seal-ctd-tags/10days?sealId=${item.name}&region=${regionCode}&date=${formattedDate}`,
      });
    }
  }

  const handleCircleClick = (area: ImageTagMapArea | MapImageAreas) => {
    window.open(area.href, '_blank', 'noopener,noreferrer');
  };

  const handleKeyDown = (e: React.KeyboardEvent, area: ImageTagMapArea | MapImageAreas) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCircleClick(area);
    }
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
          {argoCoords.map((area, index) => (
            <area
              key={area.wmoId ?? index}
              shape={area.shape}
              coords={area.coords.join(',')}
              alt={`Argo wmoId ${area.wmoId}`}
              onClick={() => handleCircleClick(area)}
              onKeyDown={(e) => handleKeyDown(e, area)}
              tabIndex={0}
              title={`Argo wmoId ${area.wmoId}`}
              role="link"
              className="cursor-pointer"
            />
          ))}
          {sealCoords.map((area) => (
            <area
              key={area.name}
              shape={area.shape}
              coords={area.coords.join(',')}
              alt={`Seal tag ${area.name}`}
              onClick={() => handleCircleClick(area)}
              onKeyDown={(e) => handleKeyDown(e, area)}
              tabIndex={0}
              title={`Seal tag ${area.name}`}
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
