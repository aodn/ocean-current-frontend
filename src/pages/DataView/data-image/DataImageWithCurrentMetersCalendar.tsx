import React, { useEffect, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Dropdown, Loading, Popup } from '@/components/Shared';
import { setIsProductImageLoading } from '@/stores/product-store/productStore';
import { fetchCurrentMetersCalendarList } from '@/services/imageList';
import { sharedQueryConfig } from '@/configs/query';
import { buildCurrentMetersCalendarImageUrl } from '@/utils/data-image-builder-utils/dataImgBuilder';
import { parseCalendarFiles } from '@/utils/current-meters-utils/calendar';
import { CURRENT_METERS_CALENDARS, CurrentMetersSubProductsKeyType } from '@/constants/currentMeters';

type DataImageWithCurrentMetersCalendarProps = {
  subProductKey: CurrentMetersSubProductsKeyType;
};

const DataImageWithCurrentMetersCalendar: React.FC<DataImageWithCurrentMetersCalendarProps> = ({ subProductKey }) => {
  const groups = CURRENT_METERS_CALENDARS[subProductKey];
  const apiProductIds = [...new Set(groups.map(({ apiProductId }) => apiProductId))];
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [isEnlarged, setIsEnlarged] = useState(false);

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
      </div>
      <button
        type="button"
        className="block cursor-zoom-in"
        aria-label="Enlarge deployment calendar"
        onClick={() => setIsEnlarged(true)}
      >
        <img
          src={imageUrl}
          alt={`Deployment calendar for ${activeGroup.label} ${activeFile.period}`}
          className="max-w-full object-contain select-none"
          onLoad={() => setIsProductImageLoading(false)}
          onError={() => setIsProductImageLoading(false)}
        />
      </button>
      <Popup isOpen={isEnlarged} onClose={() => setIsEnlarged(false)} imageUrl={imageUrl} isImage />
    </div>
  );
};

export default DataImageWithCurrentMetersCalendar;
