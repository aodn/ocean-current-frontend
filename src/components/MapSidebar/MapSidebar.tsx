import useProductStore from '@/stores/product-store/productStore';
import { getProductPathWithSubProduct } from '@/utils/product-utils/product';
import { sidebarProductsNav } from '@/data/sidebarProductsNav';
import { useQueryParams } from '@/hooks';
import { RootProductID } from '@/types/product';
import { SidebarProductID } from '@/configs/products/landing';
import MenuList from '@/components/Shared/MenuList/MenuList';

const MapSidebar: React.FC = () => {
  const { updateQueryParamsAndNavigate } = useQueryParams();
  const useProductId = useProductStore((state) => state.productParams.productId);
  const productIdWithoutSubProduct = useProductId.split('-')[0];

  const handleProductChange = (id: RootProductID) => {
    if (id === productIdWithoutSubProduct) {
      return;
    }

    let queryToUpdate = { region: null } as Record<string, string | null>;

    // EAC Mooring Array has data from only one region, we're setting the region automatically so user shouldn't need to manually select the region
    if (id === 'EACMooringArray') {
      queryToUpdate = { region: 'Brisbane' };
    }

    if (id === 'currentMeters') {
      queryToUpdate = { region: null };
    }

    // Another product's date would be treated as an explicit Tidal Currents date
    if (id === 'tidalCurrents') {
      queryToUpdate = { region: null, date: null };
    }

    // Relative path — MapSidebar only ever renders under /map/*, so switching products here
    // always stays in the interactive map view (see #522). The "land directly on a figure"
    // landing config only applies to the navbar and the /product page's own dropdown.
    const targetPath = getProductPathWithSubProduct(id);
    updateQueryParamsAndNavigate(
      targetPath,
      queryToUpdate,
      productIdWithoutSubProduct === 'gliders' || id === 'gliders',
    );
  };

  return (
    <div className="shadow-menu w-full overflow-hidden rounded-md">
      <MenuList
        showIcons
        widePadding
        elements={sidebarProductsNav}
        selectedId={productIdWithoutSubProduct as SidebarProductID}
        onItemClick={({ id }) => handleProductChange(id)}
        testId="map-sidebar-menu"
      />
    </div>
  );
};

export default MapSidebar;
