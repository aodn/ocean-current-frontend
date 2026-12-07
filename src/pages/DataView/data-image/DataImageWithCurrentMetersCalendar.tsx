import React, { useEffect, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Dropdown, Loading, Popup } from '@/components/Shared';
import { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { fetchCurrentMetersCalendarList } from '@/services/imageList';
import { sharedQueryConfig } from '@/configs/query';
import { buildCurrentMetersCalendarImageUrl } from '@/utils/data-image-builder-utils/dataImgBuilder';
import { CurrentMetersCalendarArea, parseCalendarFiles } from '@/utils/current-meters-utils/calendar';
import {
  CURRENT_METERS_CALENDARS,
  CurrentMetersPlotPath,
  CurrentMetersRegion,
  CurrentMetersSubProductsKey,
  CurrentMetersSubProductsKeyType,
} from '@/constants/currentMeters';
import { getCurrentMetersCalendarAreas } from '@/services/currentMeters';
import { setDeploymentPlot } from '@/stores/current-meters-store/currentMeters';
import { currentMetersMapDataPointsFlat } from '@/data/current-meter/mapDataPoints';
import { currentMeterSYearOptionsData } from '@/data/current-meter/sidebarOptions';
import { CurrentMetersDeploymentPlotNames } from '@/types/currentMeters';
import useQueryParams from '@/hooks/useQueryParams/useQueryParams';

type DataImageWithCurrentMetersCalendarProps = {
  subProductKey: CurrentMetersSubProductsKeyType;
};

const DataImageWithCurrentMetersCalendar: React.FC<DataImageWithCurrentMetersCalendarProps> = ({ subProductKey }) => {
  const groups = CURRENT_METERS_CALENDARS[subProductKey];
  const apiProductIds = [...new Set(groups.map(({ apiProductId }) => apiProductId))];
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [isEnlarged, setIsEnlarged] = useState(false);
  const [loadedImage, setLoadedImage] = useState<{ src: string; width: number; height: number }>();
  const { updateQueryParams } = useQueryParams();

  const { lists, isLoading } = useQueries({
    queries: apiProductIds.map((apiProductId) => ({
      queryKey: ['current-meters-calendar', apiProductId],
      queryFn: () => fetchCurrentMetersCalendarList(apiProductId),
      ...sharedQueryConfig,
    })),
    combine: (results) => ({
      lists: results.flatMap((result) => result.data ?? []),
      isLoading: results.some((result) => result.isLoading),
    }),
  });

  const calendarFiles = parseCalendarFiles(lists, groups);
  const groupElements = groups.filter(({ id }) => calendarFiles.some(({ group }) => group === id));

  // Fall back to the first group and its newest period when the selection isn't
  // available (first render, sub-product change, or a group without that period).
  const activeGroup = groupElements.find(({ id }) => id === selectedGroup) ?? groupElements[0];
  const groupFiles = calendarFiles.filter(({ group }) => group === activeGroup?.id);
  const activeFile = groupFiles.find(({ period }) => period === selectedPeriod) ?? groupFiles[groupFiles.length - 1];

  // Show whatever loaded: for the Moored Instrument Array one list can fail
  // while the other still has calendars.
  const hasNoImage = !isLoading && !activeFile;

  // The clickable areas only exist in the legacy HTML page. Without them the calendar still shows.
  const pagePath = activeFile && activeGroup ? `${activeFile.path}/${activeGroup.page}` : '';
  const { data: pageAreas } = useQuery({
    queryKey: ['current-meters-calendar-areas', pagePath],
    queryFn: () => getCurrentMetersCalendarAreas(pagePath),
    enabled: !!pagePath,
    ...sharedQueryConfig,
  });

  useEffect(() => {
    if (hasNoImage) setIsProductImageLoading(false);
  }, [hasNoImage]);

  if (isLoading) return <Loading />;

  if (hasNoImage) {
    return (
      <div className="h-full bg-white px-4 py-2">
        <p className="text-imos-grey py-2">Deployment calendar not available.</p>
      </div>
    );
  }

  const imageUrl = buildCurrentMetersCalendarImageUrl(activeFile.path, activeFile.file);
  const size = loadedImage?.src === imageUrl ? loadedImage : undefined;
  const areas = pageAreas?.[activeFile.file.replace(/\.gif$/, '')] ?? [];

  const openDeployment = ({ station, deployment }: CurrentMetersCalendarArea) => {
    setDeploymentPlot(station as CurrentMetersDeploymentPlotNames);
    updateQueryParams({
      deploymentPlot: station,
      // Only the Moored Instrument Array has regions besides Australia.
      region:
        subProductKey === CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY
          ? (currentMetersMapDataPointsFlat.find(({ name }) => name === station)?.region ?? CurrentMetersRegion.Aust)
          : CurrentMetersRegion.Aust,
      date: currentMeterSYearOptionsData[0].id, // all time
      view: null,
      deployment,
    });
  };

  const areaButtons =
    size &&
    areas.map((area) => {
      const [left, top, right, bottom] = area.rect;
      const label = `Open ${area.deployment} ${
        area.plotType === CurrentMetersPlotPath.VELOCITY_VECTOR ? 'velocity vector' : 'depth-time'
      } plot`;
      return (
        <button
          key={`${area.rect.join(',')}:${area.deployment}`}
          type="button"
          aria-label={label}
          title={label}
          className="hover:bg-imos-calypso-blue/30 focus-visible:outline-imos-deep-blue absolute cursor-pointer focus-visible:z-10 focus-visible:outline-2"
          style={{
            left: `${(left / size.width) * 100}%`,
            top: `${(top / size.height) * 100}%`,
            width: `${((right - left) / size.width) * 100}%`,
            height: `${((bottom - top) / size.height) * 100}%`,
          }}
          onClick={() => openDeployment(area)}
        />
      );
    });

  return (
    <div className="h-full bg-white px-4 py-2">
      <div className="mb-4 flex flex-wrap gap-4">
        <div className="min-w-60">
          <h4 className="text-imos-grey py-1">Array</h4>
          <div className="h-10">
            <Dropdown
              elements={groupElements}
              selectedId={activeGroup.id}
              onChange={(elem) => setSelectedGroup(elem.id)}
              ariaLabel="Calendar array"
              toggleTestId="current-meters-calendar-group"
              smallDropdown
            />
          </div>
        </div>
        <div className="min-w-40">
          <h4 className="text-imos-grey py-1">Period</h4>
          <div className="h-10">
            <Dropdown
              elements={groupFiles.map(({ period }) => ({ id: period, label: period }))}
              selectedId={activeFile.period}
              onChange={(elem) => setSelectedPeriod(elem.id)}
              ariaLabel="Calendar period"
              toggleTestId="current-meters-calendar-period"
              smallDropdown
            />
          </div>
        </div>
        <button
          type="button"
          className="border-imos-calypso-blue/50 text-imos-deep-blue self-end rounded-md border bg-white px-3 py-2"
          aria-label="Enlarge deployment calendar"
          onClick={() => setIsEnlarged(true)}
        >
          Enlarge
        </button>
      </div>
      <div className="relative inline-block max-w-full align-top">
        <img
          src={imageUrl}
          alt={`Deployment calendar for ${activeGroup.label} ${activeFile.period}`}
          className="block max-w-full select-none"
          onLoad={({ currentTarget }) => {
            setLoadedImage({ src: imageUrl, width: currentTarget.naturalWidth, height: currentTarget.naturalHeight });
            setIsProductImageLoading(false);
          }}
          onError={() => setIsProductImageLoading(false)}
        />
        {areaButtons}
      </div>
      <Popup isOpen={isEnlarged} onClose={() => setIsEnlarged(false)} imageUrl={imageUrl} isImage>
        {areaButtons}
      </Popup>
    </div>
  );
};

export default DataImageWithCurrentMetersCalendar;
