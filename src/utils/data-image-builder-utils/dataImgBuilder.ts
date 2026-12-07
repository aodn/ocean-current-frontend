import dayjs, { Dayjs } from 'dayjs';
import { RegionScope } from '@/constants/region';
import { imageUrlConfig } from '@/configs/image';
import { CurrentMetersDepth, CurrentMetersProperty, CurrentMetersRegion } from '@/constants/currentMeters';
import { TidalCurrentsRegion } from '@/constants/tidalCurrents';
import { ArgoDepths } from '@/constants/argo';
import { DateFormat, OceanColourDateItem } from '@/types/date';
import { AnyProductID, ProductID, RootProductID } from '@/types/product';
import { apiConfig } from '@/configs/api';
import { ImageListResponse } from '@/types/imageList';
import { getDateFormatByProductIdAndRegionScope } from '@/utils/date-utils/date';
import { findLeafFlatProductById } from '../product-utils/product';

type ProductVideoUrlBuilder = Partial<Record<RootProductID, string>> & {
  default: string;
};

const getBaseUrlByProductId = (productId: AnyProductID): string =>
  productId === 'surfaceWaves' ? imageUrlConfig.imageS3BaseUrl : imageUrlConfig.imageBaseUrl;

const getTargetRegionScopePath = (regionScope: RegionScope): RegionScope =>
  [RegionScope.Au, RegionScope.State].includes(regionScope) ? RegionScope.State : RegionScope.Local;

const validateProductAndSubProduct = (productId: ProductID, regionScope: RegionScope): void => {
  const productData = findLeafFlatProductById(productId);
  if (!productData) {
    throw new Error(`Product type ${productId} is not supported`);
  }

  if (regionScope === RegionScope.State && productData.stateSegment === undefined) {
    throw new Error(`Product ${productId} does not support state region`);
  }
};

const getProductSegmentByProductId = (productId: ProductID, regionScope: RegionScope): string => {
  const product = findLeafFlatProductById(productId);

  if (!product) {
    throw new Error(`Product with id ${productId} not found`);
  }

  /*
  This product was removed from the original site.
  if (productId === 'monthlyMeans-CLIM_CNESCARS') {
    return '30d_MEAN_v1';
  }
  */

  const segment = regionScope === RegionScope.State ? product.stateSegment : product.localSegment;
  return segment ? `${segment}` : '';
};

const formatDateByProductId = (productId: ProductID, date: string, regionScope: RegionScope): string => {
  const product = findLeafFlatProductById(productId);

  if (!product) {
    throw new Error(`Product with id ${productId} not found`);
  }

  if (productId === 'monthlyMeans-30day') {
    const inputDate = dayjs(date);
    const currentDate = dayjs();

    // Only check if before 15th for the current month
    if (inputDate.month() === currentDate.month() && inputDate.year() === currentDate.year()) {
      if (inputDate.date() < 15) {
        // If current month and before the 15th, return the 15th of last month
        return inputDate.subtract(1, 'month').date(15).format(DateFormat.DAY);
      }
    }

    // For past months or current month on/after the 15th, return the 15th of that month
    return inputDate.date(15).format(DateFormat.DAY);
  }

  if (
    (productId === 'adjustedSeaLevelAnomaly-sla' && regionScope === RegionScope.Local) ||
    productId === 'adjustedSeaLevelAnomaly-nonTidalSla'
  ) {
    return dayjs(date).format(DateFormat.HOUR);
  }

  // There is an edge case when the region scope is RegionScope.Au
  const dateFormat = product.dateFormat
    ? regionScope === RegionScope.Local
      ? product.dateFormat.localFormat
      : product.dateFormat.stateFormat
    : DateFormat.DAY;
  return dayjs(date).format(dateFormat || DateFormat.DAY);
};

const buildDefaultFallbackImageUrl = (
  productId: ProductID,
  regionCode: string,
  regionScope: RegionScope,
  date: string,
  isProxyRequired: boolean = false,
): string => {
  const product = findLeafFlatProductById(productId);
  if (!product) {
    throw new Error(`Product with id ${productId} not found`);
  }

  const productSegment = getProductSegmentByProductId(productId, regionScope);
  const formattedDate = formatDateByProductId(productId, date, regionScope);

  // Determine the root product ID for base URL selection
  const rootProductId = product.parentId || productId;
  const remoteBaseUrl = getBaseUrlByProductId(rootProductId as RootProductID);
  const productUrl = {
    surfaceWaves: () => {
      const dayjsDate = dayjs(date);
      const formattedDate = dayjsDate.format(DateFormat.HOUR);
      const year = dayjsDate.format(DateFormat.YEAR_ONLY);
      const month = dayjsDate.format(DateFormat.MONTH_ONLY);

      const baseUrl = isProxyRequired ? apiConfig.s3ProxyURL : remoteBaseUrl;
      return `${baseUrl}/WAVES/y${year}/m${month}/${formattedDate}.gif`;
    },
    oceanColourLocal: () => {
      const dateTimeSegment = dayjs(date).format(DateFormat.HOUR);
      const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : remoteBaseUrl;
      return `${baseUrl}/${regionCode}_chl/${dateTimeSegment}.gif`;
    },
    adjustedSeaLevelAnomaly: () => {
      const updatedRegionCode = regionCode === 'Au' ? 'ht' : regionCode;
      const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : remoteBaseUrl;
      return `${baseUrl}/${updatedRegionCode}/${formattedDate}.gif`;
    },
    EACMooringArray: () => {
      const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : remoteBaseUrl;
      return `${baseUrl}/EAC_array_figures/SST/Brisbane/${formattedDate}.gif`;
    },
    default: () => {
      const subProductSegment = product.imgPath ? `/${product.imgPath}` : '';
      const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : remoteBaseUrl;
      return `${baseUrl}/${productSegment}${subProductSegment}/${regionCode}/${formattedDate}.gif`;
    },
  };

  if (productId === 'surfaceWaves-wave') {
    return productUrl.surfaceWaves();
  }

  if (productId.startsWith('oceanColour-') && regionScope === RegionScope.Local) {
    return productUrl.oceanColourLocal();
  }

  if (productId === 'adjustedSeaLevelAnomaly-sst') {
    return productUrl.adjustedSeaLevelAnomaly();
  }

  if (productId === 'EACMooringArray') {
    return productUrl.EACMooringArray();
  }

  return productUrl.default();
};

const buildProductVideoUrl = (
  productId: ProductID,
  regionCode: string,
  regionScope: RegionScope,
  date: string,
  isProxyRequired: boolean = false,
): string => {
  const productData = findLeafFlatProductById(productId);

  if (!productData) {
    throw new Error(`Product with id ${productId} not found`);
  }

  const segment = regionScope === RegionScope.State ? productData.stateSegment : productData.localSegment;
  const productSegment = segment ? `${segment}` : '';
  const subProductSegment = productData.imgPath ? `/${productData.imgPath}` : '';
  const imgPath = productData.imgPath ?? '';

  const year = dayjs(date).format(DateFormat.YEAR_ONLY);
  const month = dayjs(date).format(DateFormat.MONTH_ONLY);
  const quarter = `Q${Math.ceil((dayjs(date).month() + 1) / 3)}`;

  // Determine the root product ID for base URL selection
  const rootProductId = productData.parentId || productId;
  const remoteBaseUrl = getBaseUrlByProductId(rootProductId as RootProductID);

  // Use proxy URLs for development/cross-origin requests
  const baseUrl = (() => {
    if (!isProxyRequired) {
      return remoteBaseUrl;
    }
    return productId === 'surfaceWaves-wave' ? apiConfig.s3ProxyURL : apiConfig.ec2ProxyURL;
  })();

  const productUrl: ProductVideoUrlBuilder = {
    surfaceWaves: `${baseUrl}/WAVES/y${year}/m${month}/Au_wave_m${month}.mp4`,
    fourHourSst: `${baseUrl}/${productSegment}/${imgPath}/${regionCode}/${regionCode}_${imgPath}_${year}${month}.mp4`,
    monthlyMeans: `${baseUrl}/${productSegment}/${regionCode}/${regionCode}.mp4`,
    default: `${baseUrl}/${productSegment}${subProductSegment}/${regionCode}/${regionCode}_${imgPath}_${year}_${quarter}.mp4`,
  };

  if (productId === 'sealCtd-sealTracks') {
    const sealCtdRegionCode = regionCode === 'GAB-Seal' ? 'GAB' : regionCode;

    return `${baseUrl}/AATAMS/${sealCtdRegionCode}/tracks/tracks_${year}.mp4`;
  }

  if (productId.startsWith('oceanColour-') && regionScope === RegionScope.Local) {
    return `${baseUrl}/${regionCode}_chl/${regionCode}_chl${dayjs(date).format(DateFormat.MONTH)}.mp4`;
  }

  if (productId === 'EACMooringArray') {
    return `${baseUrl}/EAC_array_figures/SST/Brisbane/Brisbane_SST_${year}_${quarter}.mp4`;
  }

  return productUrl[productData.parentId as keyof typeof productUrl] || productUrl.default;
};

const buildSSTTimeseriesImageUrl = (region: string) => {
  return `${imageUrlConfig.imageBaseUrl}/MM_SSTA/MMA/${region}_Anomaly_1993-latest.gif`;
};

const buildEACMooringArrayImageUrl = (date: Dayjs, isProxyRequired: boolean = false) => {
  const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : imageUrlConfig.imageBaseUrl;
  return `${baseUrl}/EAC_array_figures/SST/Brisbane/${date.format(DateFormat.DAY)}.gif`;
};

const buildArgoImageUrl = (worldMeteorologicalOrgId: string, date: Dayjs, cycle: string, depth: string): string => {
  const profiles = depth === ArgoDepths['2000M'] ? 'profiles' : 'profiles_s';
  const formatDate = dayjs(date).format(DateFormat.DAY);
  return `${imageUrlConfig.imageBaseUrl}/${profiles}/${worldMeteorologicalOrgId}/${formatDate}_${worldMeteorologicalOrgId}_${cycle}.gif`;
};

const buildCurrentMetersMapImageUrl = (
  region: CurrentMetersRegion,
  date: string,
  property: CurrentMetersProperty,
  depth: CurrentMetersDepth,
): string => {
  const formattedYear = date === '0000' ? '' : `_${date}`;

  return `${imageUrlConfig.imageBaseUrl}/timeseries/ANMN_P54/mapst/${region}_${property}_${depth}${formattedYear}.gif`;
};

const buildCurrentMetersDataImageUrl = (deploymentPlotPath: string, plotId: string) => {
  return `${imageUrlConfig.imageBaseUrl}${deploymentPlotPath}/${plotId}.gif`;
};

const buildCurrentMetersCalendarImageUrl = (calendarPath: string, fileName: string) => {
  return `${imageUrlConfig.imageBaseUrl}${calendarPath}/${fileName}`;
};

const buildSurfaceWavesImageUrl = (date: Dayjs): string => {
  const formattedDate = date.format(DateFormat.HOUR);
  const year = date.format(DateFormat.YEAR_ONLY);
  const month = date.format(DateFormat.MONTH_ONLY);
  return `${imageUrlConfig.imageS3BaseUrl}/WAVES/y${year}/m${month}/${formattedDate}.gif`;
};

const buildSurfaceWavesBuoyTimeseriesImageUrl = (buoyRegion: string, date: Dayjs): string => {
  const formattedDate = date.format('YYYYMMDD[T]HH00');
  const year = date.format(DateFormat.YEAR_ONLY);
  const month = date.format(DateFormat.MONTH_ONLY);
  const formattedBuoyLocation = encodeURIComponent(buoyRegion.replaceAll('_', ' '));

  return `${imageUrlConfig.imageS3BaseUrl}/WAVES_TS/${formattedBuoyLocation}/y${year}/m${month}/${formattedDate}_BuoyTS.png`;
};

/**
 * Tidal Currents files sit in year folders, but the folder year does not always match the
 * file's year: e.g. `tides/Bass_hv/2026/` holds `202512310200.gif` and `202701020100.gif`,
 * and there is no `2025/` folder. Resolve the folder from the indexed image list (the real
 * location on the server) and only fall back to the date's year when the file isn't listed.
 * Returned without leading/trailing slashes, e.g. `tides/Bass_hv/2026`.
 */
const getTidalCurrentsFolderPath = (
  region: string,
  subProduct: string,
  date: Dayjs,
  tidalCurrentsImageData?: ImageListResponse[],
): string => {
  const fileName = `${date.format(DateFormat.MINUTE)}.gif`;
  const year = date.format(DateFormat.YEAR_ONLY);
  const prodFolder = subProduct === 'tidalCurrents-spd' ? 'spd' : 'hv';
  const trimSlashes = (path: string) => path.replace(/^\/+|\/+$/g, '');

  // A file can be in two year folders (2026/ and 2027/ both hold 202612310000.gif, with
  // different content). Prefer the folder matching the file's year, so the choice doesn't
  // depend on the order of the image list.
  const indexedPaths = (tidalCurrentsImageData ?? [])
    .filter((item) => item.files.some((e) => e.name === fileName))
    .map((item) => trimSlashes(item.path));
  const indexedPath = indexedPaths.find((path) => path.endsWith(`/${year}`)) ?? indexedPaths[0];
  if (indexedPath) return indexedPath;

  return `tides/${region}_${prodFolder}/${year}`;
};

const buildTidalCurrentsMapImageUrl = (
  region: string,
  subProduct: string,
  date: Dayjs,
  tidalCurrentsImageData?: ImageListResponse[],
): string => {
  if (region === TidalCurrentsRegion.Aust) return `${imageUrlConfig.imageBaseUrl}/tides/tidemapindex.gif`;
  const folderPath = getTidalCurrentsFolderPath(region, subProduct, date, tidalCurrentsImageData);
  return `${imageUrlConfig.imageBaseUrl}/${folderPath}/${date.format(DateFormat.MINUTE)}.gif`;
};

// Relative to the EC2 proxy client. Uses the same folder as the map image, as files with the
// same name can exist in two year folders with different content (e.g. 2026/ and 2027/ both
// hold 202612310000.gif), and the clickable areas must match the image shown.
const buildTidalCurrentsTagFileUrl = (
  region: string,
  subProduct: string,
  date: Dayjs,
  tidalCurrentsImageData?: ImageListResponse[],
): string => {
  const folderPath = getTidalCurrentsFolderPath(region, subProduct, date, tidalCurrentsImageData);
  return `${folderPath}/${date.format(DateFormat.MINUTE)}.txt`;
};

const buildTidalCurrentsDataImageUrl = (point: string, date: Dayjs): string => {
  const formattedDate = date.format(DateFormat.MONTH);
  return `${imageUrlConfig.imageBaseUrl}/tides/monthplots/${point}_${formattedDate}.gif`;
};

const buildSealCtdMapImageUrl = (region: string, date: Dayjs): string => {
  const formattedRegion = region === 'GAB-Seal' ? 'GAB' : region;

  return `${imageUrlConfig.imageBaseUrl}/AATAMS/${formattedRegion}/tracks/${date.format(DateFormat.DAY)}.gif`;
};

// the imageBaseUrl is not included below as we need to validate the image urls and will need to be added in once API is implemented
const buildSealCtdGraphImageUrl = (region: string, date: Dayjs, subProduct: string, page: number = 0): string => {
  if (subProduct === 'sealCtd-timeseriesTemperature') {
    if (region === 'GAB-Seal') {
      const currYear = date.format(DateFormat.YEAR_ONLY);
      const prevYear = date.subtract(1, 'year').format(DateFormat.YEAR_ONLY);
      return `/AATAMS/GAB/timeseries/T_${prevYear}_${currYear}_p${page}.gif`;
    }
    return `/AATAMS/${region}/timeseries/T_${date.format(DateFormat.YEAR_ONLY)}_p${page}.gif`;
  }

  // subProduct === 'sealCtd-timeseriesSalinity'
  if (region === 'GAB-Seal') {
    const currYear = date.format(DateFormat.YEAR_ONLY);
    const prevYear = date.subtract(1, 'year').format(DateFormat.YEAR_ONLY);
    return `/AATAMS/GAB/timeseries/S_${prevYear}_${currYear}_p${page}.gif`;
  }
  return `/AATAMS/${region}/timeseries/S_${date.format(DateFormat.YEAR_ONLY)}_p${page}.gif`;
};

const buildSealCtdTagsDataImageUrl = (sealTagId: string, date: Dayjs, productId: ProductID): string => {
  const type = productId.split('-')[1];
  if (type === '10days') {
    return `${imageUrlConfig.imageBaseUrl}/AATAMS/SATTAGS/${sealTagId}/10days/${date.format(DateFormat.DAY)}.gif`;
  }

  const filename = () => {
    switch (type) {
      case 'temperature':
        return 'T';
      case 'salinity':
        return 'S';
      case 'ts':
        return 'TS';
      default:
        return 'timeseries';
    }
  };

  return `${imageUrlConfig.imageBaseUrl}/AATAMS/SATTAGS/${sealTagId}/${filename()}.gif`;
};

/**
 * FishSOOP Au-scope finder/locator map. Built directly because the `maps/`
 * folder is deliberately not indexed (navigation aid, not data).
 */
const buildFishSoopFinderImageUrl = (date: Dayjs): string => {
  const year = date.format(DateFormat.YEAR_ONLY);
  return `${imageUrlConfig.imageBaseUrl}/fishsoop/maps/${year}/${date.format(DateFormat.DAY)}.gif`;
};

/** FishSOOP daily regional profile plot (all 18 region folders, including `Au`). */
const buildFishSoopProfileImageUrl = (regionCode: string, date: Dayjs): string => {
  const year = date.format(DateFormat.YEAR_ONLY);
  return `${imageUrlConfig.imageBaseUrl}/fishsoop/${regionCode}/${year}/${date.format(DateFormat.DAY)}.gif`;
};

/**
 * FishSOOP anomaly image, resolved from the API image list: the frontend parses
 * the raw `tanom_…` filenames and maps the sidebar selection back to the exact
 * list entry (same approach as tidalCurrents/oceanColour).
 */
const buildFishSoopAnomalyImageUrl = (entry: { path: string; name: string }): string => {
  const path = entry.path.startsWith('/') ? entry.path : `/${entry.path}`;
  return `${imageUrlConfig.imageBaseUrl}${path}/${entry.name}`;
};

const buildOceanColourImageUrl = (
  regionCode: string,
  formattedDate: string,
  dateList: OceanColourDateItem[],
  isProxyRequired: boolean = false,
): string => {
  const baseUrl = isProxyRequired ? apiConfig.ec2ProxyURL : imageUrlConfig.imageBaseUrl;

  const dateItem = dateList.find((item) => item.date === formattedDate);

  if (dateItem && dateItem.path) {
    // Use the path from the API response (e.g., "/TimorP_chl" or "/TimorP_chl/2024")
    return `${baseUrl}${dateItem.path}/${formattedDate}.gif`;
  }

  return `${baseUrl}/${regionCode}_chl/${formattedDate}.gif`;
};

/**
 * Shared URL builder for video-enabled products.
 * Used by both chooseImg (static image display) and useVideoCreation (GIF generation).
 * Products with specialised params (argo, currentMeters, tidalCurrents, sealCtdTags)
 * are handled separately by their callers before falling through to this function.
 */
const buildStaticImageUrl = (
  productId: ProductID,
  date: Dayjs,
  regionPath: string,
  regionScope: RegionScope,
  targetPathRegion: RegionScope,
  regionCode: string | null,
  options?: {
    oceanColourDateList?: OceanColourDateItem[];
    isProxyRequired?: boolean;
  },
): string => {
  switch (true) {
    case productId === 'swotGsla-mdt': {
      const baseUrl = options?.isProxyRequired ? apiConfig.ec2ProxyURL : imageUrlConfig.imageBaseUrl;
      const mdtRegion = regionCode ?? 'Au';
      return `${baseUrl}/DR_SWOT/MDTCMEMS/${mdtRegion}/${mdtRegion}.gif`;
    }
    case productId === 'fishSOOP-profiles':
      return regionScope === RegionScope.Au
        ? buildFishSoopFinderImageUrl(date)
        : buildFishSoopProfileImageUrl(regionCode ?? 'Au', date);
    case productId === 'sixDaySst-timeseries':
      return buildSSTTimeseriesImageUrl(regionPath);
    case productId === 'EACMooringArray':
      return buildEACMooringArrayImageUrl(date, options?.isProxyRequired);
    case productId === 'sealCtd-sealTracks':
      return buildSealCtdMapImageUrl(regionCode ?? 'POLAR', date);
    case productId === 'surfaceWaves-wave':
      return buildSurfaceWavesImageUrl(date);
    case productId === 'oceanColour-chlA' && !!options?.oceanColourDateList: {
      const dateFormat = getDateFormatByProductIdAndRegionScope(productId, regionScope);
      const formattedDate = date.format(dateFormat);
      return buildOceanColourImageUrl(regionPath, formattedDate, options.oceanColourDateList, options.isProxyRequired);
    }
    default:
      return buildDefaultFallbackImageUrl(
        productId,
        regionPath,
        targetPathRegion,
        date.toString(),
        options?.isProxyRequired,
      );
  }
};

export {
  getTargetRegionScopePath,
  getProductSegmentByProductId,
  formatDateByProductId,
  validateProductAndSubProduct,
  buildOceanColourImageUrl,
  buildArgoImageUrl,
  buildSurfaceWavesImageUrl,
  buildProductVideoUrl,
  buildCurrentMetersMapImageUrl,
  buildCurrentMetersDataImageUrl,
  buildCurrentMetersCalendarImageUrl,
  buildSSTTimeseriesImageUrl,
  buildEACMooringArrayImageUrl,
  buildTidalCurrentsMapImageUrl,
  buildTidalCurrentsTagFileUrl,
  buildTidalCurrentsDataImageUrl,
  buildSealCtdMapImageUrl,
  buildSealCtdGraphImageUrl,
  buildSealCtdTagsDataImageUrl,
  buildSurfaceWavesBuoyTimeseriesImageUrl,
  buildFishSoopFinderImageUrl,
  buildFishSoopProfileImageUrl,
  buildFishSoopAnomalyImageUrl,
  buildStaticImageUrl,
};
