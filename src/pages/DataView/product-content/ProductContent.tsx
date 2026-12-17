import React, { useEffect, useState, useMemo, useCallback } from 'react';
import dayjs from 'dayjs';
import { useOutletContext } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  buildArgoImageUrl,
  buildCurrentMetersMapImageUrl,
  buildTidalCurrentsMapImageUrl,
  buildTidalCurrentsDataImageUrl,
  buildSealCtdMapImageUrl,
  buildSealCtdTagsDataImageUrl,
  buildSurfaceWavesBuoyTimeseriesImageUrl,
  buildFishSoopAnomalyImageUrl,
  buildStaticImageUrl,
  buildProductVideoUrl,
} from '@/utils/data-image-builder-utils/dataImgBuilder';
import { resolveFishSoopAnomaly } from '@/utils/fish-soop-utils/fishSoopAnomaly';
import { setArgoProfileCycles } from '@/stores/argo-store/argoStore';
import { Loading } from '@/components/Shared';
import { checkProductHasSubProduct } from '@/utils/product-utils/product';
import { fetchArgoProfileCyclesByWmoId } from '@/services/argo';
import { sharedQueryConfig } from '@/configs/query';
import { VideoPlayerOutletContext } from '@/types/router';
import ErrorImage from '@/components/Shared/ErrorImage/ErrorImage';
import { DateFormat } from '@/types/date';
import {
  CURRENT_METERS_CALENDAR_VIEW,
  CurrentMetersSubProductsKey,
  CurrentMetersSubProductsKeyType,
} from '@/constants/currentMeters';
import { TidalCurrentsRegion } from '@/constants/tidalCurrents';
import { CurrentMetersDeploymentPlotNames } from '@/types/currentMeters';
import { RegionScope } from '@/constants/region';
import useProductStore from '@/stores/product-store/productStore';
import { parseDateParamForList } from '@/hooks/useDateNavigation/useDateNavigation';
import { useDateList } from '@/hooks';
import DataImageWithArgoMap from '../data-image/DataImageWithArgoMap';
import DataImageWithCurrentMetersMap from '../data-image/DataImageWithCurrentMetersMap';
import DataImageWithFishSoopMap from '../data-image/DataImageWithFishSoopMap';
import DataImageWithCurrentMetersPlots from '../data-image/DataImageWithCurrentMetersPlots';
import DataImageWithCurrentMetersCalendar from '../data-image/DataImageWithCurrentMetersCalendar';
import DataImageWithTidalCurrentsMap from '../data-image/DataImageWithTidalCurrentsMap';
import DataImageWithSealCtdGraphs from '../data-image/DataImageWithSealCtdGraphs';
import DataImageWithArgoAndSealCTDMap from '../data-image/DataImageWithArgoAndSealCTDMap';
import DataImageWithBuoyMap from '../data-image/DataImageWithBuoyMap';
import DataImage from '../data-image/DataImage';
import { useProductContentData } from './hooks/useProductContentData';
import { checkArgoTagsAvailability } from './utils/argoTagsUtils';
import { processOceanColourDateList } from './utils/oceanColourUtils';

const ProductContent: React.FC = () => {
  const [imgLoadError, setImgLoadError] = useState<string | null>(null);
  const { showVideo } = useOutletContext<VideoPlayerOutletContext>();

  // Get all product data using custom hook
  const {
    productChecks,
    useDate,
    useRegionCode,
    useProductId,
    useArgoProfileCycles,
    mainProduct,
    subProduct,
    argoParams,
    currentMetersParams,
    fishSoopParams,
    fishSoopAnomalyEntries,
    isFishSoopAnomalyListLoading,
    urlParams,
    hasSelectedParams,
    regionData,
    argoTagFilePath,
    oceanColourImageData,
    tidalCurrentsImageData,
    dateString,
  } = useProductContentData();

  const {
    isArgo,
    isCurrentMeters,
    isTidalCurrents,
    isSealCtd,
    isSealCtdTags,
    isOceanColourChlA,
    isSurfaceWavesBuoyTimeseries,
    isFishSoopProfiles,
    isFishSoopAnomaly,
    isFishSoopAverageAnomalies,
  } = productChecks;

  const isDateResolving = useProductStore((state) => state.isDateResolving);
  // Mirrors the loading gate already used by DataImageWithArgoMap: while the date list for
  // the current product is still loading, `useDate` may still hold a stale/default date
  // (e.g. the previous product's, if we landed here without a `date` param), so a resulting
  // image 404 shouldn't yet be treated as a genuine "not available" error.
  const { isLoading: isProductDateListLoading, dateList } = useDateList({ productId: useProductId, mode: 'list' });

  // Determine if we should render with argo tags
  const shouldRenderDataImageWithArgoTags = useMemo(
    () => !isArgo && checkArgoTagsAvailability(useProductId, regionData.scope),
    [isArgo, useProductId, regionData.scope],
  );
  // Process ocean colour date list
  const oceanColourDateList = useMemo(
    () => (isOceanColourChlA ? processOceanColourDateList(oceanColourImageData) : []),
    [isOceanColourChlA, oceanColourImageData],
  );

  // Resolve the FishSOOP anomaly selection (region/quarter/layer or average page)
  // back to the exact entry in the parsed image list
  const fishSoopAnomalyResolved = useMemo(() => {
    if (!isFishSoopAnomaly && !isFishSoopAverageAnomalies) return null;
    const isQuarterly = useProductId === 'fishSOOP-quarterlyAnomalies';
    return resolveFishSoopAnomaly(fishSoopAnomalyEntries, {
      mode: isFishSoopAverageAnomalies ? 'average' : 'region',
      region: fishSoopParams.region,
      quarter: isQuarterly ? fishSoopParams.quarter : '',
      layer: fishSoopParams.layer,
      avgPage: fishSoopParams.avgPage,
    });
  }, [isFishSoopAnomaly, isFishSoopAverageAnomalies, useProductId, fishSoopAnomalyEntries, fishSoopParams]);

  // Fetch Argo profile cycles — shares cache with useDateList and WmoSection via the same query key
  const { data: argoProfileCyclesData } = useQuery({
    queryKey: ['argoDateList', argoParams.worldMeteorologicalOrgId],
    queryFn: () => fetchArgoProfileCyclesByWmoId(argoParams.worldMeteorologicalOrgId),
    enabled: isArgo && !!argoParams.worldMeteorologicalOrgId,
    ...sharedQueryConfig,
  });

  // The URL changes one render before the store. Use the indexed hour for both the map and its Argo tags.
  const isFilledSst = useProductId === 'fourHourSst-sstFilled';
  const requested = urlParams.date;
  const isIndexedHour = isFilledSst && requested && dateList.some((item) => item.date === requested);
  const mapDate =
    isIndexedHour && useDate.format(DateFormat.HOUR) !== requested ? dayjs(requested, DateFormat.HOUR, true) : useDate;

  // Build image URL
  const chooseImg = useCallback((): string | undefined => {
    try {
      // Video-disabled products with specialised params
      switch (true) {
        case isArgo:
          return buildArgoImageUrl(argoParams.worldMeteorologicalOrgId, useDate, argoParams.cycle, argoParams.depth);
        case isCurrentMeters:
          return buildCurrentMetersMapImageUrl(
            currentMetersParams.region,
            currentMetersParams.date,
            currentMetersParams.property,
            currentMetersParams.depth,
          );
        case isTidalCurrents && !hasSelectedParams.point:
          return buildTidalCurrentsMapImageUrl(useRegionCode ?? 'Au', useProductId, useDate, tidalCurrentsImageData);
        case isTidalCurrents && hasSelectedParams.point && !!urlParams.point:
          return buildTidalCurrentsDataImageUrl(urlParams.point!, useDate);
        case isSealCtd && useProductId !== 'sealCtd-sealTracks':
          return buildSealCtdMapImageUrl(useRegionCode ?? 'POLAR', useDate);
        case isSealCtdTags && hasSelectedParams.sealCtdTag && !!urlParams.sealCtdTag:
          return buildSealCtdTagsDataImageUrl(urlParams.sealCtdTag!, useDate, useProductId);
        case useProductId === 'surfaceWaves-buoyTimeseries' && hasSelectedParams.buoyRegion && !!urlParams.buoyRegion:
          return buildSurfaceWavesBuoyTimeseriesImageUrl(urlParams.buoyRegion!, useDate);
        case isFishSoopAnomaly || isFishSoopAverageAnomalies:
          return fishSoopAnomalyResolved?.entry
            ? buildFishSoopAnomalyImageUrl(fishSoopAnomalyResolved.entry)
            : undefined;
        // All other products (video-enabled) through the shared builder
        default:
          return buildStaticImageUrl(
            useProductId,
            mapDate,
            regionData.path ?? 'Au',
            regionData.scope,
            regionData.targetPath,
            useRegionCode,
            { oceanColourDateList },
          );
      }
    } catch (e) {
      if (e instanceof Error) {
        console.error(e);
        setImgLoadError('Image not available');
      }
    }
  }, [
    isArgo,
    isCurrentMeters,
    isTidalCurrents,
    isSealCtd,
    isSealCtdTags,
    isFishSoopAnomaly,
    isFishSoopAverageAnomalies,
    fishSoopAnomalyResolved,
    useProductId,
    useDate,
    mapDate,
    regionData,
    useRegionCode,
    argoParams,
    currentMetersParams,
    hasSelectedParams,
    urlParams,
    oceanColourDateList,
    tidalCurrentsImageData,
  ]);

  // Build media URL (video or image)
  const buildMediaUrl = useCallback((): string => {
    const imgUrl = chooseImg();
    const videoUrl = buildProductVideoUrl(
      useProductId,
      regionData.path ?? 'Au',
      regionData.targetPath,
      useDate.toString(),
      true, // Use proxy for videos to avoid CORS issues on mobile/Safari
    );
    return showVideo ? videoUrl : imgUrl!;
  }, [chooseImg, showVideo, useProductId, regionData, useDate]);

  // Error handler
  const handleError = useCallback(() => {
    setImgLoadError('Media not available');
  }, []);

  // Reset error state when dependencies change
  useEffect(() => {
    setImgLoadError(null);
  }, [
    mainProduct,
    subProduct,
    argoParams.cycle,
    argoParams.depth,
    regionData.path,
    regionData.targetPath,
    dateString,
    argoParams.worldMeteorologicalOrgId,
    useArgoProfileCycles,
  ]);

  useEffect(() => {
    if (argoProfileCyclesData) {
      setArgoProfileCycles(argoProfileCyclesData);
    }
  }, [argoProfileCyclesData]);

  // Early returns for error/loading states
  if (isArgo && !argoParams.worldMeteorologicalOrgId) {
    return <ErrorImage date={useDate} productId="argo" />;
  }

  if (isSurfaceWavesBuoyTimeseries && !hasSelectedParams.buoyRegion) {
    return <ErrorImage date={useDate} productId="surfaceWaves-buoyTimeseries" />;
  }

  if (!mainProduct || !useProductId) {
    return <Loading />;
  }

  if (imgLoadError) {
    // The date list may still be resolving the actual latest date for this product (e.g. we
    // landed here without a `date` param and `useDate` still holds a stale value) — a 404
    // caused by that isn't a genuine error, so show a loading state instead until it settles.
    if (isDateResolving || isProductDateListLoading) {
      return <Loading />;
    }
    return <ErrorImage date={useDate} productId={mainProduct.key} />;
  }

  const isHasSubProduct = checkProductHasSubProduct(mainProduct?.key);
  if (isHasSubProduct && !subProduct) {
    return <Loading />;
  }

  // FishSOOP anomalies: wait for the image list, then require a matching entry
  if (isFishSoopAnomaly || isFishSoopAverageAnomalies) {
    if (isFishSoopAnomalyListLoading) {
      return <Loading />;
    }
    if (!fishSoopAnomalyResolved?.entry) {
      return <ErrorImage date={useDate} productId={useProductId} />;
    }
  }

  // Video rendering
  if (showVideo) {
    return (
      <div className="h-full bg-white">
        <video
          className="max-h-[80vh] w-full object-contain select-none"
          controls
          playsInline
          preload="auto"
          onError={handleError}
        >
          <source src={buildMediaUrl()} type="video/mp4" />
          <track default kind="captions" srcLang="en" />
          Your browser does not support the video tag.
        </video>
      </div>
    );
  }

  // Wait for date corrections, but keep the map mounted on ordinary date steps.
  if (isFilledSst) {
    if (isProductDateListLoading || !requested || isDateResolving) return <Loading />;
    if (!isIndexedHour) {
      const { resolvedDateParam } = parseDateParamForList(
        requested,
        DateFormat.HOUR,
        dateList.map((item) => item.date),
        useProductId,
      );
      if (resolvedDateParam) return <Loading />;
    }
  }

  // Render with Argo tags: eac-mooring-array, four-hour-sst, six-hour-sst, and ocean-colour-chl-a, adjusted-sea-level-anomaly
  if (shouldRenderDataImageWithArgoTags) {
    return (
      <DataImageWithArgoMap
        src={chooseImg()!}
        date={mapDate}
        productId={useProductId}
        regionCode={regionData.path ?? 'Au'}
        regionScope={regionData.scope}
        argoTagFilePath={argoTagFilePath!}
      />
    );
  }

  // Tidal currents
  if (isTidalCurrents) {
    // Without a requested date, wait for the default one to be written to the URL.
    const isRegionalMap =
      !hasSelectedParams.point &&
      useRegionCode !== TidalCurrentsRegion.Aust &&
      (!urlParams.date || dayjs(urlParams.date, DateFormat.MINUTE, true).isValid());

    // Wait for the date to resolve against its own list. A station only depends on its monthplots, not on the map.
    if (isRegionalMap || hasSelectedParams.point) {
      const tidalDateFormat = hasSelectedParams.point ? DateFormat.MONTH : DateFormat.MINUTE;
      if (!isProductDateListLoading && !dateList.length) {
        return <ErrorImage date={useDate} productId={useProductId} />;
      }
      const isDateReady =
        !isProductDateListLoading &&
        useDate.format(tidalDateFormat) === urlParams.date &&
        dateList.some(({ date }) => date === urlParams.date);
      if (!isDateReady) return <Loading />;
    }

    return (
      <DataImageWithTidalCurrentsMap
        mainProduct={mainProduct}
        src={chooseImg()!}
        date={useDate}
        productId={useProductId}
        region={useRegionCode ?? 'Au'}
        tidalCurrentsImageData={tidalCurrentsImageData}
      />
    );
  }

  // Surface waves
  if (mainProduct.key === 'surfaceWaves') {
    if (useProductId === 'surfaceWaves-buoyTimeseries') {
      return <DataImage src={chooseImg()!} onError={handleError} />;
    }
    return <DataImageWithBuoyMap src={chooseImg()!} date={useDate} productId={useProductId} />;
  }

  // Seal CTD tracks
  if (subProduct?.key === 'sealCtd-sealTracks') {
    return (
      <DataImageWithArgoAndSealCTDMap
        src={chooseImg()!}
        date={useDate}
        productId={useProductId}
        regionCode={useRegionCode ?? 'POLAR'}
      />
    );
  }

  // Seal CTD timeseries
  if (subProduct?.key === 'sealCtd-timeseriesSalinity' || subProduct?.key === 'sealCtd-timeseriesTemperature') {
    return (
      <DataImageWithSealCtdGraphs
        mainProduct={mainProduct}
        date={useDate}
        productId={useProductId}
        region={useRegionCode ?? 'POLAR'}
      />
    );
  }

  // FishSOOP regional profiles at Au scope: the clickable finder/locator map
  if (isFishSoopProfiles && regionData.scope === RegionScope.Au) {
    return <DataImageWithFishSoopMap src={chooseImg()!} date={useDate} />;
  }

  // The calendar view lives only in the URL (`?view=calendar`).
  if (isCurrentMeters && urlParams.view === CURRENT_METERS_CALENDAR_VIEW && subProduct) {
    return <DataImageWithCurrentMetersCalendar subProductKey={subProduct.key as CurrentMetersSubProductsKeyType} />;
  }
  // Use the store (not the URL) as source of truth — a stale URL deploymentPlot
  // would otherwise route to the plot view with an empty store value.
  if (isCurrentMeters) {
    if (
      subProduct?.key === CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY &&
      currentMetersParams.deploymentPlot === ''
    ) {
      return (
        <DataImageWithCurrentMetersMap
          mainProduct={mainProduct}
          src={chooseImg()!}
          date={currentMetersParams.date}
          regionCode={currentMetersParams.region}
        />
      );
    }
    return (
      <DataImageWithCurrentMetersPlots
        deploymentPlot={currentMetersParams.deploymentPlot as CurrentMetersDeploymentPlotNames}
        deployment={urlParams.deployment}
      />
    );
  }
  // Default data image
  return <DataImage src={chooseImg()!} onError={handleError} />;
};

export default ProductContent;
