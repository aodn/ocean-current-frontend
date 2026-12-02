import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Loading } from '@/components/Shared';
import type { ProductMapLinkProps } from '@/components/Shared/ProductMapLink/ProductMapLink';
import useProductConvert from '@/stores/product-store/hooks/useProductConvert';
import { ProductSidebarText } from '@/constants/textConstant';
import useDateStore from '@/stores/date-store/dateStore';
import { useMultipleRegionLatestDates } from '@/services/hooks';
import { setProductId } from '@/stores/product-store/productStore';
import {
  setCurrentMetersDate,
  setDepth,
  setDeploymentPlot,
  setProperty,
  setRegion,
} from '@/stores/current-meters-store/currentMeters';
import {
  CurrentMetersDepth,
  CurrentMetersProperty,
  CurrentMetersRegion,
  CurrentMetersSubProductsKey,
} from '@/constants/currentMeters';
import { currentMeterSYearOptionsData } from '@/data/current-meter/sidebarOptions';
import { ProductID } from '@/types/product';
import useProductCheck from '@/stores/product-store/hooks/useProductCheck';
import { useQueryParams } from '@/hooks';
import { findLeafFlatProductById, getProductLegend } from '@/utils/product-utils/product';
import { isProductAvailableInRegion } from '@/utils/region-utils/region';
import { DEFAULT_SUB_PRODUCT_ROUTES } from '@/configs/products/default-routes';
import Legend from './components/Legend';
import MiniMap from './components/MiniMap';
import ProductDropdown from './components/ProductDropdown';
import CurrentMetersFilters from './components/CurrentMetersFilters';
import FishSoopFilters from './components/FishSoopFilters';
import { dataSources, getProductInfoByKey } from './utils';
import WmoSection from './components/WmoSection';
import ArgoFilters from './components/ArgoFilters';
import ProductSummary from './components/ProductSummary';
import SubProductOptions from './components/SubProductOptions';
import DataSources from './components/DataSources';
import CollapsibleSection from './components/CollapsibleSection';
import GlidersFilters from './components/GlidersFilters';

// Sub-products that must be disabled in the sidebar when the currently selected
// region is not in their region-availability list. Add more ChildProductIDs here
// to extend region-gating to other sub-products.
const REGION_GATED_SUB_PRODUCTS: ProductID[] = [
  'sixDaySst-timeseries',
  'adjustedSeaLevelAnomaly-sla',
  'adjustedSeaLevelAnomaly-centiles',
  'adjustedSeaLevelAnomaly-sst',
  'adjustedSeaLevelAnomaly-nonTidalSla',
];

const ProductSideBar = ({ showMiniMap, mapLink }: { showMiniMap: boolean; mapLink?: ProductMapLinkProps }) => {
  const [searchParams] = useSearchParams();
  const { mainProduct, subProduct, subProducts } = useProductConvert();
  const { updateQueryParamsAndNavigate, getQueryParamsByKey } = useQueryParams();
  const useDate = useDateStore((state) => state.date);
  const { isArgo, isCurrentMeters, isSealCtd, isSurfaceWaves, isFishSoop } = useProductCheck();

  const mooredInstrumentArrayPath = useMemo(() => {
    return (
      findLeafFlatProductById(CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY)?.path ||
      DEFAULT_SUB_PRODUCT_ROUTES['currentMeters']
    );
  }, []);

  const latestDatesRegionQueries = useMultipleRegionLatestDates(
    subProducts.map((s) => s.key),
    isSealCtd,
  );
  const latestDatesRegionData = latestDatesRegionQueries.map((q) => q.data);
  const isLatestDatesRegionLoading = latestDatesRegionQueries.some((q) => q.isLoading);

  const subProductOptionButtonDisable = useMemo(() => {
    if (isSealCtd) return isLatestDatesRegionLoading;
    return false;
  }, [isSealCtd, isLatestDatesRegionLoading]);

  const subProductDisabledKeys = useMemo<ProductID[]>(() => {
    const region = searchParams.get('region');
    const disabledKeys: ProductID[] = [];

    if (isSurfaceWaves && (!region || region === 'Au')) {
      disabledKeys.push('surfaceWaves-buoyTimeseries');
    }

    if (region) {
      REGION_GATED_SUB_PRODUCTS.forEach((key) => {
        if (subProducts.some((s) => s.key === key) && !isProductAvailableInRegion(key, region)) {
          disabledKeys.push(key);
        }
      });
    }

    return disabledKeys;
  }, [isSurfaceWaves, searchParams, subProducts]);

  if (!mainProduct) {
    return <Loading />;
  }

  const isGliders = mainProduct.key === 'gliders';
  const productInfo = getProductInfoByKey(mainProduct.key, subProduct?.key);
  const productLegendItems = getProductLegend(mainProduct.key, subProduct?.key);

  const getDataSources = dataSources(useDate);
  const filteredDataSources = getDataSources.filter((source) => source.product.includes(mainProduct.key));

  const handleSubProductChange = (key: ProductID, subProductPath: string) => {
    if (key === subProduct?.key) {
      return;
    }
    const targetPath = `${mainProduct.path}/${subProductPath}`;

    if (subProduct?.key === 'surfaceWaves-buoyTimeseries' && key === 'surfaceWaves-wave') {
      // Let the route update the product after the Australia region is in the URL.
      updateQueryParamsAndNavigate(targetPath, { region: 'Au' });
      return;
    }

    setProductId(key);
    let updateParam = {};

    if (isCurrentMeters && subProductPath !== mooredInstrumentArrayPath) {
      const allTime = currentMeterSYearOptionsData[0].id;
      setRegion(CurrentMetersRegion.Aust);
      setDepth(CurrentMetersDepth.ONE);
      setProperty(CurrentMetersProperty.vrms);
      setCurrentMetersDate(allTime);
      updateParam = {
        region: CurrentMetersRegion.Aust,
        property: CurrentMetersProperty.vrms,
        date: allTime,
        depth: CurrentMetersDepth.ONE,
      };
    }

    // Switching to moored-instrument-array means returning to the region
    // overview, so any plot carried over from another sub-product would
    // point at a deployment that does not exist here and would fail to load.
    if (isCurrentMeters && subProductPath === mooredInstrumentArrayPath) {
      setDeploymentPlot('');
      updateParam = { deploymentPlot: null };
    }

    // Drop params that don't apply to the target FishSOOP sub-product: profiles
    // is date-driven; the region-based anomaly products have no date axis; the
    // average overview has neither date nor region/quarter/layer (page only).
    if (isFishSoop) {
      if (key === 'fishSOOP-profiles') {
        updateParam = { quarter: null, layer: null, page: null };
      } else if (key === 'fishSOOP-averageAnomalies') {
        updateParam = { date: null, quarter: null, layer: null, region: null };
      } else {
        updateParam = { date: null, page: null };
      }
    }

    if (isSealCtd) {
      const currentRegion = getQueryParamsByKey('region');
      const targetLatestDate = latestDatesRegionData
        .find((p) => p?.productId === key)
        ?.regionLatestDates.find((r) => r.region === currentRegion)?.latestDate;
      updateParam = targetLatestDate
        ? {
            date: targetLatestDate,
          }
        : {};
    }
    updateQueryParamsAndNavigate(targetPath, updateParam);
  };

  return (
    <div className="mt-2 rounded-none bg-white md:mt-0 md:rounded-md">
      <div className="hidden md:block">
        <ProductDropdown mainProductKey={mainProduct.key} />
      </div>
      {showMiniMap && (
        <div className="hidden md:block">
          <MiniMap mapLink={mapLink} />
        </div>
      )}

      <div className="*:border-imos-light-blue *:border-b-1 [&>*:last-child]:border-b-0">
        {productInfo && <ProductSummary productInfo={productInfo} />}

        {subProduct && subProducts.length > 0 && (
          <CollapsibleSection title={ProductSidebarText.OPTIONS}>
            <SubProductOptions
              subProducts={subProducts}
              subProductKey={subProduct?.key}
              handleSubProductChange={handleSubProductChange}
              disabled={subProductOptionButtonDisable}
              disabledKeys={subProductDisabledKeys}
            />
          </CollapsibleSection>
        )}

        {filteredDataSources.length > 0 && (
          <CollapsibleSection title={ProductSidebarText.DATA_SOURCES}>
            <DataSources filteredDataSources={filteredDataSources} />
          </CollapsibleSection>
        )}

        {isArgo && (
          <CollapsibleSection title={ProductSidebarText.WMO}>
            <WmoSection />
          </CollapsibleSection>
        )}

        {isArgo && (
          <CollapsibleSection title={ProductSidebarText.ARGO_PROFILES}>
            <ArgoFilters />
          </CollapsibleSection>
        )}

        {isCurrentMeters && <CurrentMetersFilters subProduct={subProduct} />}

        {isFishSoop && <FishSoopFilters subProduct={subProduct} />}

        {isGliders && <GlidersFilters />}

        {productLegendItems && productLegendItems.length > 0 && (
          <CollapsibleSection title={ProductSidebarText.LEGEND}>
            <Legend legendItems={productLegendItems} title={productInfo?.title ?? mainProduct.title} />
          </CollapsibleSection>
        )}
      </div>
    </div>
  );
};

export default ProductSideBar;
