export function gliderProfileHref(missionId: string, window: string, date?: string) {
  const params = new URLSearchParams({ missionId, window });
  if (date) params.set('date', date);
  return `/product/gliders?${params}`;
}

export function copyGliderTsIndexFilters(source: URLSearchParams, target: URLSearchParams) {
  for (const key of ['platform', 'mode', 'startDate', 'endDate']) {
    const value = source.get(key);
    if (value) target.set(key, value);
  }
  return target;
}
