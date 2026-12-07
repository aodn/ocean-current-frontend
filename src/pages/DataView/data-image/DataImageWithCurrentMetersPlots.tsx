import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dropdown, Loading } from '@/components/Shared';
import { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { buildCurrentMetersDataImageUrl } from '@/utils/data-image-builder-utils/dataImgBuilder';
import { CurrentMetersPlotPath, CurrentMetersPlotTitle } from '@/constants/currentMeters';
import { CurrentMetersDeploymentPlotNames } from '@/types/currentMeters';
import { fetchCurrentMetersPlotsList } from '@/services/imageList';
import { DropdownElement } from '@/components/Shared/Dropdown/types/dropdown.types';

const filterLatestAndRemoveFileExtension = (files: string[] | undefined): DropdownElement<string>[] => {
  if (!files) return [];
  return files
    .filter((file) => !file.includes('latest'))
    .map((file) => ({
      label: file.replace('.gif', ''),
      id: file.replace('.gif', ''),
    }));
};

type DataImageWithCurrentMetersPlotsProps = {
  deploymentPlot: CurrentMetersDeploymentPlotNames;
  /** Deployment to open, e.g. from a calendar click: the plot name without `_xyz`/`_zt`. */
  deployment?: string | null;
};

const DataImageWithCurrentMetersPlots: React.FC<DataImageWithCurrentMetersPlotsProps> = ({
  deploymentPlot,
  deployment,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [selectedVelocityId, setSelectedVelocityId] = useState<string | null>(null);
  const [selectedDepthTimeId, setSelectedDepthTimeId] = useState<string | null>(null);
  const [velocityImageLoaded, setVelocityImageLoaded] = useState(false);
  const [depthTimeImageLoaded, setDepthTimeImageLoaded] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['current-meters-plots', deploymentPlot],
    queryFn: () => fetchCurrentMetersPlotsList(deploymentPlot),
    enabled: !!deploymentPlot,
  });

  const velocityList = data?.depthData?.find(({ depth }) => depth === CurrentMetersPlotPath.VELOCITY_VECTOR);
  const depthTimeList = data?.depthData?.find(({ depth }) => depth === CurrentMetersPlotPath.DEPTH_TIME);

  const velocityElements = useMemo(() => filterLatestAndRemoveFileExtension(velocityList?.files), [velocityList]);
  const depthTimeElements = useMemo(() => filterLatestAndRemoveFileExtension(depthTimeList?.files), [depthTimeList]);

  useEffect(() => {
    // Open the requested deployment when it has this plot type. Otherwise open the newest:
    // the API sorts files by name, so the last one matches the legacy `latest.gif` symlink.
    const pick = (elements: DropdownElement<string>[], type: CurrentMetersPlotPath) =>
      elements.find(({ id }) => id === `${deployment}_${type}`)?.id ?? elements[elements.length - 1]?.id;

    if (velocityElements.length > 0) {
      setSelectedVelocityId(pick(velocityElements, CurrentMetersPlotPath.VELOCITY_VECTOR));
    }
    if (depthTimeElements.length > 0) {
      setSelectedDepthTimeId(pick(depthTimeElements, CurrentMetersPlotPath.DEPTH_TIME));
    }
  }, [depthTimeElements, velocityElements, deployment]);

  useEffect(() => {
    setVelocityImageLoaded(false);
  }, [selectedVelocityId]);

  useEffect(() => {
    setDepthTimeImageLoaded(false);
  }, [selectedDepthTimeId]);

  useEffect(() => {
    if (isLoading) return;
    const velocityDone = !selectedVelocityId || !velocityList || velocityImageLoaded;
    const depthTimeDone = !selectedDepthTimeId || !depthTimeList || depthTimeImageLoaded;
    if (velocityDone && depthTimeDone) {
      setIsProductImageLoading(false);
    }
  }, [
    isLoading,
    velocityImageLoaded,
    depthTimeImageLoaded,
    selectedVelocityId,
    selectedDepthTimeId,
    velocityList,
    depthTimeList,
  ]);

  return (
    <div className="h-full bg-white px-4 py-2">
      <div className="relative mb-4 inline-block w-full">
        <h3 className="text-imos-grey py-2 text-lg font-medium">{CurrentMetersPlotTitle.VELOCITY_VECTOR_PLOTS}</h3>
        <Dropdown
          elements={velocityElements}
          selectedId={selectedVelocityId}
          onChange={(elem) => {
            setSelectedVelocityId(elem.id);
          }}
          smallDropdown
        />
        {isLoading || !selectedVelocityId || !velocityList ? (
          <Loading />
        ) : (
          <img
            ref={imgRef}
            src={buildCurrentMetersDataImageUrl(velocityList.path, selectedVelocityId)}
            alt={`Layer-average velocity vector scatter plots for deployment plot ${deploymentPlot}`}
            className="mt-2 max-h-[80vh] object-contain select-none"
            onLoad={() => setVelocityImageLoaded(true)}
            onError={() => setVelocityImageLoaded(true)}
          />
        )}
      </div>
      <div className="relative inline-block w-full">
        <h3 className="text-imos-grey py-2 text-lg font-medium">{CurrentMetersPlotTitle.DEPTH_TIME_PLOTS}</h3>
        <Dropdown
          elements={depthTimeElements}
          selectedId={selectedDepthTimeId}
          onChange={(elem) => {
            setSelectedDepthTimeId(elem.id);
          }}
          smallDropdown
        />
        {isLoading || !selectedDepthTimeId || !depthTimeList ? (
          <Loading />
        ) : (
          <img
            ref={imgRef}
            src={buildCurrentMetersDataImageUrl(depthTimeList.path, selectedDepthTimeId)}
            alt={`Depth-time plots for deployment plot ${deploymentPlot}`}
            className="mt-2 max-h-[80vh] object-contain select-none"
            onLoad={() => setDepthTimeImageLoaded(true)}
            onError={() => setDepthTimeImageLoaded(true)}
          />
        )}
      </div>
    </div>
  );
};

export default DataImageWithCurrentMetersPlots;
