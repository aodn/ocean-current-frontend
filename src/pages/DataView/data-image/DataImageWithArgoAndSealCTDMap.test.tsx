import { act, fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { createQueryWrapper } from '@/test/queryClientUtils';
import { getSealCtdMapTags } from '@/services/sealCtd';
import DataImageWithArgoAndSealCTDMap from './DataImageWithArgoAndSealCTDMap';

vi.mock('@/services/sealCtd', () => ({ getSealCtdMapTags: vi.fn() }));
vi.mock('@/hooks', () => ({ useResizeObserver: vi.fn() }));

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
    expect(area).toHaveAttribute('coords', `${Math.round(100 + x / 2)},${Math.round((height - y) / 2)},5`);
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
