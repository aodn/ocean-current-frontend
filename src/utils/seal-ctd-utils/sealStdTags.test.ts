import { parseArgoAndSealLocationsTagData } from './sealStdTags';

it.each([
  ['a non-numeric WMO id', '1901831x 235'],
  ['a non-numeric cycle', '1901831 235x'],
  ['a missing cycle', '1901831'],
  ['a zero WMO id', '0 235'],
  ['an unsafe WMO id', '99999999999999999999 235'],
])('drops an Argo line with %s and keeps the other markers', (_, ids) => {
  const { argoTags, sealTags } = parseArgoAndSealLocationsTagData(
    `Argo 0.1 0.2 ${ids}\nArgo 0.3 0.4 1901928 038 bodc R1901928_038.nc\nSealCTD 0.5 0.6 Q9901553`,
  );
  expect(argoTags).toMatchObject([{ wmoId: 1901928, cycle: 38 }]);
  expect(sealTags).toMatchObject([{ name: 'Q9901553' }]);
});
