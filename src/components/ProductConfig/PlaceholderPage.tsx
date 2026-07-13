import { Empty } from 'antd';
import { PRODUCT_CONFIG_MENU_LABELS, type ProductConfigMenuKey } from '../../data/productConfigNav';

interface PlaceholderPageProps {
  menuKey: ProductConfigMenuKey;
}

export function PlaceholderPage({ menuKey }: PlaceholderPageProps) {
  const title = PRODUCT_CONFIG_MENU_LABELS[menuKey];

  return (
    <div className="product-config__placeholder">
      <Empty description={`${title}功能开发中`} />
    </div>
  );
}
