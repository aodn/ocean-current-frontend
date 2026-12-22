import { act, fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { createQueryWrapper } from '@/test/queryClientUtils';
import { getSealCtdMapTags } from '@/services/sealCtd';
import DataImageWithArgoAndSealCTDMap from './DataImageWithArgoAndSealCTDMap';

vi.mock('@/services/sealCtd', () => ({ getSealCtdMapTags: vi.fn() }));
vi.mock('@/hooks', () => ({ useResizeObserver: vi.fn(), useMediaQuery: () => false }));

it.each([
  { region: 'NSW', date: '20130605', seal: 'Q9900588', x: 318.8682, y: 340.28611, width: 700, height: 540 },
  { region: 'GAB', date: '20151225', seal: 'Q9900817', x: 218.1991, y: 414.1, width: 650, height: 560 },
])(
  'centres $region tag coordinates on the fitted Tracks image',
  async ({ region, date, seal, x, y, width, height }) => {
    vi.mocked(getSealCtdMapTags).mockResolvedValue(`SealCTD ${x} ${y} ${seal}`);
    render(
      <DataImageWithArgoAndSealCTDMap
        productId="sealCtd-sealTracks"
        src="/tracks.gif"
        regionCode={region}
        date={dayjs(date)}
      />,
      { wrapper: createQueryWrapper() },
    );
    const image = screen.getByRole<HTMLImageElement>('img');
    Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } });
    // Half-size bitmap, with a 100px margin on each side.
    image.width = width / 2 + 200;
    image.height = height / 2;
    fireEvent.load(image);
    const area = await screen.findByTitle(`Seal tag ${seal}`);
    expect(area).toHaveAttribute('coords', `${Math.round(100 + x / 2)},${Math.round((height - y) / 2)},8`);
  },
);

it('ignores late POLAR tags after switching to NSW', async () => {
  let finishPolar!: (tags: string) => void;
  const polar = new Promise<string>((resolve) => {
    finishPolar = resolve;
  });
  vi.mocked(getSealCtdMapTags).mockReturnValueOnce(polar).mockResolvedValueOnce('SealCTD 319 340 Q9900588');
  const view = (region: string) => (
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src={`/${region}/tracks.gif`}
      regionCode={region}
      date={dayjs('20130605')}
    />
  );
  const { rerender } = render(view('POLAR'), { wrapper: createQueryWrapper() });
  rerender(view('NSW'));
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: 700 }, naturalHeight: { value: 540 } });
  image.width = 700;
  image.height = 540;
  fireEvent.load(image);
  await screen.findByTitle('Seal tag Q9900588');
  await act(async () => {
    finishPolar('SealCTD 0.2 0.3 Q9901553');
    await polar;
  });
  expect(screen.getByTitle('Seal tag Q9900588')).toBeInTheDocument();
  expect(screen.queryByTitle('Seal tag Q9901553')).toBeNull();
});

it('chooses the nearest overlapping seal or float while keyboard activation follows focus', async () => {
  vi.mocked(getSealCtdMapTags).mockResolvedValue(`Argo 100 200 1901831 235 aoml R1901831_235.nc
SealCTD 106 200 Q9901578
SealCTD 111 200 Q9901553`);
  render(
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src="/tracks.gif"
      regionCode="NSW"
      date={dayjs('20220225')}
    />,
    { wrapper: createQueryWrapper() },
  );
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: 700 }, naturalHeight: { value: 540 } });
  image.width = 700;
  image.height = 540;
  vi.spyOn(image, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 50, 700, 540));
  fireEvent.load(image);
  const argo = await screen.findByTitle('Argo wmoId 1901831');
  const seal = screen.getByTitle('Seal tag Q9901578');
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  try {
    // Native image maps deliver clicks to the first matching area.
    fireEvent.click(argo, { detail: 1, clientX: 131, clientY: 390 });
    fireEvent(argo, new MouseEvent('pointermove', { bubbles: true, clientX: 135, clientY: 390 }));
    expect(argo).toHaveAttribute('title', 'Seal tag Q9901578');
    fireEvent.click(argo, { detail: 1, clientX: 135, clientY: 390 });
    fireEvent.pointerLeave(argo);
    expect(argo).toHaveAttribute('title', 'Argo wmoId 1901831');
    fireEvent.click(seal, { detail: 1, clientX: 140, clientY: 390 });
    fireEvent.keyDown(seal, { key: 'Enter' });
    fireEvent.keyDown(argo, { key: ' ' });
    const floatUrl = '/product/argo?wmoid=1901831&cycle=235&depth=0-2000m&date=20220225';
    const sealUrl = '/product/seal-ctd-tags/10days?sealId=Q9901578&region=NSW&date=20220225';
    expect(open.mock.calls.map(([url]) => url)).toEqual([
      floatUrl,
      sealUrl,
      sealUrl.replace('Q9901578', 'Q9901553'),
      sealUrl,
      floatUrl,
    ]);
  } finally {
    open.mockRestore();
  }
});
