import React, { useCallback, useEffect, useRef, useState } from 'react';
import dayjs, { Dayjs } from 'dayjs';
import { useSearchParams } from 'react-router';
import { useQueryClient, useIsFetching } from '@tanstack/react-query';
import { fetchArgoProfileCyclesByWmoId } from '@/services/argo';
import { sharedQueryConfig } from '@/configs/query';
import { getDateFormatByProductIdAndRegionScope } from '@/utils/date-utils/date';
import { calculateImageScales } from '@/utils/general-utils/general';
import { ImageTagMapArea } from '@/types/argo';
import { convertCoordsBasedOnImageScale } from '@/utils/argo-utils/argoTag';
import ErrorImage from '@/components/Shared/ErrorImage/ErrorImage';
import useProductConvert from '@/stores/product-store/hooks/useProductConvert';
import { ArgoDepths } from '@/constants/argo';
import { RegionScope } from '@/constants/region';
import { useImageTags } from '@/services/hooks';
import { ProductID } from '@/types/product';
import { DateFormat } from '@/types/date';
import { useDateList, useResizeObserver } from '@/hooks';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { LinearProgress } from '@/components/Shared';
import { glidersHref } from '@/utils/gliders-map-utils/links';
import { cn } from '@/utils/classname-util/cn';

type DataImageWithArgoMapProps = {
  src: string;
  productId: ProductID;
  regionCode: string;
  regionScope: RegionScope;
  date: Dayjs;
  argoTagFilePath: string;
};

type TooltipState = { text: string; x: number; y: number } | null;

const DataImageWithArgoMap: React.FC<DataImageWithArgoMapProps> = ({
  src,
  productId,
  regionCode,
  regionScope,
  date,
  argoTagFilePath,
}) => {
  const dateFormat = getDateFormatByProductIdAndRegionScope(productId, regionScope);
  const dateFormatted = dayjs(date).format(dateFormat);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [coords, setCoords] = useState<ImageTagMapArea[]>([]);
  // Track which src caused the error so stale errors from the previous src don't flash.
  const [imgErrorSrc, setImgErrorSrc] = useState<string | null>(null);
  const imgLoadError = imgErrorSrc === src;
  const [tooltip, setTooltip] = useState<TooltipState>(null);
  const { mainProduct } = useProductConvert();
  const isProductImageLoading = useProductStore((state) => state.isProductImageLoading);
  const isDateResolving = useProductStore((state) => state.isDateResolving);
  // Non-Tidal SLA product images use HOUR format but its tag file uses DAY format.
  // tagDateFormat may therefore be coarser (shorter) than the image dateFormat.
  const tagDateFormat = productId === 'adjustedSeaLevelAnomaly-nonTidalSla' ? DateFormat.DAY : dateFormat;
  const { isLoading: isDateListLoading, dateList } = useDateList({ productId, mode: 'list' });
  const [searchParams] = useSearchParams();
  // With no date in the URL, the date list is about to write its latest date there. Until it does,
  // the image is for the store's stale date (e.g. landing on SWOT from Current Meters, see #10132).
  const isAwaitingListDate = !searchParams.get('date') && !!dateList?.length;
  // Only fetch tags once the date is confirmed to exist in the available dates list.
  // This prevents a spurious 404 when the date store holds the default "yesterday" value
  // before the real latest date (which may be weeks/months old) has been resolved from the API.
  // startsWith handles the case where tagDateFormat is coarser than the image format:
  // e.g. dateList entry "2026051106" (HOUR) starts with tagDateStr "20260511" (DAY).
  const tagDateStr = date.format(tagDateFormat);
  const isTagDateAvailable = !isDateListLoading && (dateList ?? []).some((d) => d.date.startsWith(tagDateStr));
  const { data } = useImageTags({
    date,
    tagPath: argoTagFilePath,
    regionCode,
    dateFormat: tagDateFormat,
    enabled: isTagDateAvailable,
  });
  const queryClient = useQueryClient();
  const isFetchingCycleDate = useIsFetching({ queryKey: ['argoDateList'] }) > 0;

  const handleAreaClick = useCallback(
    async (e: React.MouseEvent, area: ImageTagMapArea) => {
      if (area.type === 'ANFOG') return;
      e.preventDefault();
      if (area.type === 'Argo') {
        const wmoId = String(area.wmoId!);
        const cycle = String(area.cycle!);
        let resolvedDate = date.format('YYYYMMDD'); // fallback: current map date
        try {
          const cycles = await queryClient.fetchQuery({
            queryKey: ['argoDateList', wmoId],
            queryFn: () => fetchArgoProfileCyclesByWmoId(wmoId),
            ...sharedQueryConfig,
          });
          const cycleEntry = cycles.find((c) => c.cycle === cycle);
          if (cycleEntry) resolvedDate = cycleEntry.date;
        } catch {
          // use fallback date
        }
        window.open(
          `/product/argo?wmoid=${wmoId}&cycle=${cycle}&depth=${ArgoDepths['2000M']}&date=${resolvedDate}`,
          '_blank',
          'noopener,noreferrer',
        );
      } else if (area.href) {
        window.open(area.href, '_blank', 'noopener,noreferrer');
      }
    },
    [queryClient, date],
  );

  const handleLoad = useCallback(() => {
    setIsProductImageLoading(false);
    if (!imgRef.current) return;

    const { naturalWidth, naturalHeight, width, height } = imgRef.current;
    const { scaleX, scaleY } = calculateImageScales(naturalWidth, naturalHeight, width, height);
    const originalCoords = data.reduce<ImageTagMapArea[]>((acc, item) => {
      const { type, coordX, coordY } = item;
      switch (type) {
        case 'SOOP':
          acc.push({ type, shape: 'circle', coords: [coordX, coordY, 10], href: '', tooltip: item.shipName });
          break;
        case 'FishSOOP':
          acc.push({
            type,
            shape: 'circle',
            coords: [coordX, coordY, 10],
            href: `/product/fish-soop/regional-profiles?region=${encodeURIComponent(item.region)}&date=${encodeURIComponent(item.date)}`,
            tooltip: type + item.region + item.date,
          });
          break;
        case 'Argo':
          acc.push({
            type,
            shape: 'circle',
            coords: [coordX, coordY, 10],
            href: `/product/argo?wmoid=${item.wmoId}&cycle=${item.cycle}&depth=${ArgoDepths['2000M']}`,
            wmoId: item.wmoId,
            cycle: item.cycle,
            tooltip: item.dataSource,
          });
          break;
        case 'ANMN':
          acc.push({ type, shape: 'circle', coords: [coordX, coordY, 10], href: '', tooltip: type + item.shipName });
          break;
        case 'ANFOG':
          acc.push({
            type,
            shape: 'circle',
            coords: [coordX, coordY, 10],
            href: glidersHref(
              `/gliders/from-image-tag?${new URLSearchParams({ mission: item.shipName, glider: item.anfogUnknown, date: dateFormatted })}`,
            ),
            alt: `Open glider mission ${item.shipName}`,
            tooltip: item.anfogUnknown + item.shipName,
          });
          break;
        default: {
          const _exhaustiveCheck: never = item;
          console.error('Unhandled ImageTag type:', _exhaustiveCheck);
        }
      }
      return acc;
    }, []);
    setCoords(convertCoordsBasedOnImageScale(originalCoords, scaleX, scaleY, naturalHeight) as ImageTagMapArea[]);
  }, [data, dateFormatted]);

  useResizeObserver('window', handleLoad);

  useEffect(() => {
    let imgElement: HTMLImageElement | null = imgRef.current;
    // Ensure imgRef.current is not null and handle cached images that may not trigger onLoad
    const timoutId = setTimeout(() => {
      if (imgRef.current) {
        if (imgRef.current.complete) {
          handleLoad();
        } else {
          imgRef.current.addEventListener('load', handleLoad);
          imgElement = imgRef.current;
        }
      }
    }, 100);

    return () => {
      clearTimeout(timoutId);
      if (imgElement) {
        imgElement.removeEventListener('load', handleLoad);
      }
    };
  }, [data, dateFormatted, handleLoad, src]);

  if (isDateResolving) {
    return <LinearProgress className="absolute top-0 right-0 left-0" />;
  }

  if (imgLoadError) {
    // Date list is still loading, or its date hasn't reached the URL yet — a valid date may be
    // determined shortly. Show LinearProgress instead of ErrorImage to avoid a misleading error state.
    if (isDateListLoading || isAwaitingListDate) {
      return <LinearProgress className="absolute top-0 right-0 left-0" />;
    }
    return <ErrorImage productId={mainProduct!.key} date={date} />;
  }

  return (
    <div className="relative inline-block h-full w-full bg-white">
      {isProductImageLoading || isFetchingCycleDate ? (
        <LinearProgress className="absolute top-0 right-0 left-0" />
      ) : (
        <div className="h-1 w-full" />
      )}
      <div className={cn('relative inline-block h-full w-full')}>
        <img
          ref={imgRef}
          src={src}
          alt={`${productId} data in ${regionCode} at ${dateFormatted}`}
          useMap="#argo-tag-map"
          className="max-h-[80vh] object-contain select-none"
          onError={() => {
            setIsProductImageLoading(false);
            setImgErrorSrc(src);
          }}
        />
        <map name="argo-tag-map">
          {coords.map((area, index) => (
            <area
              key={`${area.tooltip ?? ''}-${area.coords[0]}-${area.coords[1]}-${index}`}
              shape={area.shape}
              coords={area.coords.join(',')}
              alt={area.alt || area.tooltip || `Area ${index + 1}`}
              data-tooltip={area.tooltip}
              onMouseEnter={(e) => area.tooltip && setTooltip({ text: area.tooltip, x: e.clientX, y: e.clientY })}
              onMouseMove={(e) => setTooltip((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null))}
              onMouseLeave={() => setTooltip(null)}
              onClick={(e) => handleAreaClick(e, area)}
              href={area.href || undefined}
              target={area.type === 'ANFOG' ? '_blank' : undefined}
              rel={area.type === 'ANFOG' ? 'noopener noreferrer' : undefined}
              aria-hidden={area.type !== 'ANFOG' || undefined}
              className="cursor-pointer"
            />
          ))}
        </map>
        {tooltip && (
          <div
            data-testid="image-map-tooltip"
            className="pointer-events-none fixed z-50 inline-flex min-h-6 flex-col items-center justify-center gap-2 rounded-sm bg-zinc-50 px-2.5 py-1 text-sm leading-5 font-normal shadow-[0_0_4px_0_rgba(0,0,0,0.25)]"
            style={{ left: tooltip.x + 12, top: tooltip.y + 12 }}
          >
            {tooltip.text}
          </div>
        )}
      </div>
    </div>
  );
};

export default DataImageWithArgoMap;
