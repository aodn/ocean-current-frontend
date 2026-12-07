import { useArgoProductValidQueryParams, useQueryParams } from '@/hooks';
import { isProductAvailableInRegion } from '@/utils/region-utils/region';
import { CURRENT_METERS_CALENDAR_VIEW } from '@/constants/currentMeters';
import useProductStore from '../productStore';
import useProductCheck from './useProductCheck';

export const useShowProductOverMap = (): boolean => {
  const {
    isArgo,
    isCurrentMeters,
    isSurfaceWavesBuoyTimeseries,
    isFishSoopProfiles,
    isFishSoopAnomaly,
    isFishSoopAverageAnomalies,
  } = useProductCheck();
  const { isArgoValid } = useArgoProductValidQueryParams();

  const { getQueryParamsByKey } = useQueryParams();
  const region = getQueryParamsByKey('region');
  const useProductId = useProductStore((state) => state.productParams.productId);

  if (isSurfaceWavesBuoyTimeseries) {
    return true;
  }

  if (isArgo) {
    return isArgoValid;
  }

  // Every Current Meters sub-product has a deployment calendar and deployment plots,
  // including Shelf, Deep and Southern Ocean, which have no region list.
  if (
    isCurrentMeters &&
    (getQueryParamsByKey('view') === CURRENT_METERS_CALENDAR_VIEW || getQueryParamsByKey('deploymentPlot'))
  ) {
    return true;
  }

  // FishSOOP anomaly image-list requests are region-less; region/quarter/layer
  // selection is driven by the sidebar filters (which do write the URL params).
  // The average overview is likewise region-less and renders the resolved image.
  if (isFishSoopAnomaly || isFishSoopAverageAnomalies) {
    return true;
  }

  // FishSOOP profiles defaults to the Au-scope finder map when no region is selected
  if (isFishSoopProfiles && useProductId) {
    return isProductAvailableInRegion(useProductId, region || 'Au');
  }

  if (!region || !useProductId) {
    return false;
  }

  return isProductAvailableInRegion(useProductId, region);
};
