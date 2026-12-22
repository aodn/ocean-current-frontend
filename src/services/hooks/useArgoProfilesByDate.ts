import { Dayjs } from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { sharedQueryConfig } from '@/configs/query';
import { fetchArgoProfilesByDate } from '@/services/argo';
import { DateFormat } from '@/types/date';
import { convertHtmlToArgo } from '@/utils/argo-utils/argo';

type Options = { enabled?: boolean; keyPrefix?: string };

const useArgoProfilesByDate = (date: Dayjs, { enabled = true, keyPrefix = 'argoProfiles' }: Options = {}) =>
  useQuery({
    queryKey: [keyPrefix, date.format(DateFormat.DAY)],
    queryFn: async () => {
      const response = await fetchArgoProfilesByDate(date);
      return convertHtmlToArgo(response.data);
    },
    ...sharedQueryConfig,
    enabled,
  });

export default useArgoProfilesByDate;
