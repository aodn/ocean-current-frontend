import { Dayjs } from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { sharedQueryConfig } from '@/configs/query';
import { getSealCtdMapTags } from '@/services/sealCtd';
import { DateFormat } from '@/types/date';
import { parseArgoAndSealLocationsTagData } from '@/utils/seal-ctd-utils/sealStdTags';

const useSealCtdMapTags = (regionCode: string, date: Dayjs) => {
  const formattedDate = date.format(DateFormat.DAY);
  const { data, isLoading, error } = useQuery({
    queryKey: ['sealCtdMapTags', regionCode, formattedDate],
    queryFn: async () => {
      const text = await getSealCtdMapTags(regionCode, formattedDate);
      return parseArgoAndSealLocationsTagData(text ?? '');
    },
    ...sharedQueryConfig,
  });

  return { data, loading: isLoading, error };
};

export default useSealCtdMapTags;
