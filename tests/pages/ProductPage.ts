import { expect, type Locator, type Page } from '@playwright/test';
import { URL_DATE_QUERY_REGEX, URL_DATE_PARAM_REGEX } from '../utils/constants/regex-patterns';
import { BasePage } from './BasePage';
import { Map } from './components/Map';
import { ImageMap } from './components/ImageMap';

export class ProductPage extends BasePage {
  readonly tsPrevious: Locator;
  readonly tsNext: Locator;
  readonly tsIndex: Locator;
  readonly backToDeployments: Locator;
  readonly fullProductMap: Locator;
  readonly map: Map;
  readonly imageMap: ImageMap;
  readonly datePicker: Locator;
  readonly datePreviousButton: Locator;
  readonly selectedDate: Locator;
  readonly dateNextButton: Locator;
  readonly resetDateButton: Locator;
  readonly productImage: Locator;
  readonly buoyMapImage: Locator;
  readonly productNotAvailableError: Locator;
  readonly readMoreButton: Locator;
  readonly regionLabel: Locator;
  readonly buoyTimeseriesButton: Locator;
  readonly mapButton: Locator;
  readonly mooredInstrumentArrayButton: Locator;
  readonly productDropdownToggle: Locator;
  readonly currentMetersCalendarToggle: Locator;
  readonly currentMetersCalendarGroup: Locator;
  readonly currentMetersCalendarPeriod: Locator;
  readonly currentMetersCalendarImage: Locator;

  constructor(page: Page) {
    super(page);
    this.tsPrevious = page.getByRole('link', { name: 'Previous', exact: true });
    this.tsNext = page.getByRole('link', { name: 'Next', exact: true });
    this.tsIndex = page.getByRole('link', { name: 'T-S index', exact: true });
    this.backToDeployments = page.getByRole('link', { name: 'Back to deployments', exact: true });
    this.fullProductMap = page.getByRole('link', { name: 'Open full product map', exact: true });
    this.map = new Map(page);
    this.imageMap = new ImageMap(page);
    this.datePicker = page.getByTestId('date-pagination');
    this.datePreviousButton = page.getByTestId('date-previous-button');
    this.selectedDate = page.getByTestId('selected-date');
    this.dateNextButton = page.getByTestId('date-next-button');
    this.resetDateButton = page.getByTestId('date-reset-button');
    this.productImage = page.locator('img[alt="product"]').first();
    this.buoyMapImage = page.locator('img[usemap="#buoy-tag-map"]');
    this.productNotAvailableError = page.locator('text=is not available for this product');
    this.readMoreButton = this.getByText('Read more', true);
    this.regionLabel = this.getByText('Region', true);
    this.buoyTimeseriesButton = this.getButton('Buoy Timeseries');
    this.mapButton = this.getButton('Map');
    this.mooredInstrumentArrayButton = this.getButton('Moored Instrument Array');
    // ProductDropdown renders twice (desktop + mobile, toggled via CSS breakpoints), so both
    // instances exist in the DOM at once — scope to the one actually visible at the current viewport.
    this.productDropdownToggle = page.locator('[data-testid="product-dropdown-toggle"]:visible');
    this.currentMetersCalendarToggle = page.getByTestId('current-meters-calendar-toggle');
    this.currentMetersCalendarGroup = page.getByTestId('current-meters-calendar-group');
    this.currentMetersCalendarPeriod = page.getByTestId('current-meters-calendar-period');
    this.currentMetersCalendarImage = page.locator('img[alt^="Deployment calendar for"]');
  }

  /** Opens the LHS product switcher and picks a product by its visible label. Stays under /product. */
  async switchProductViaDropdown(productLabel: string): Promise<void> {
    await this.productDropdownToggle.click();
    await this.page.locator('[data-testid="dropdown-menu"]:visible').getByText(productLabel, { exact: true }).click();
  }

  getAboutDatasetButton(datasetName: string): Locator {
    return this.getButton(`About ${datasetName} dataset`, false);
  }

  async waitForImageMap(): Promise<void> {
    await this.imageMap.waitForAreas();
  }

  async clickBuoy(name: string): Promise<void> {
    const buoy = this.page.getByAltText(`${name} buoy`, { exact: true });
    const [x, y] = (await buoy.getAttribute('coords'))!.split(',').map(Number);
    await this.buoyMapImage.click({ position: { x, y }, force: true });
  }

  async getSelectedDateValue(): Promise<string | null> {
    return await this.selectedDate.getAttribute('data-timestamp');
  }

  async getResolvedDate(): Promise<string> {
    await this.page.waitForURL(URL_DATE_QUERY_REGEX, { timeout: 15000 });
    const date = this.getSearchParamFromURL('date');
    expect(date).toMatch(URL_DATE_PARAM_REGEX);
    return date as string;
  }

  async getDateParam(): Promise<string | null> {
    // Give the app time to resolve the date and update the URL
    await this.page.waitForTimeout(3000);
    return this.getSearchParamFromURL('date');
  }

  parseDateParam(dateStr: string): Date {
    const year = parseInt(dateStr.slice(0, 4));
    const month = parseInt(dateStr.slice(4, 6)) - 1;
    const day = dateStr.length >= 8 ? parseInt(dateStr.slice(6, 8)) : 1;
    return new Date(year, month, day);
  }
}
