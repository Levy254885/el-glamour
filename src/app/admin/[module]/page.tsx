'use client';
import { useParams } from 'next/navigation';
import ResourceManager from '@/components/admin/ResourceManager';
import InventoryAdmin from '@/components/admin/InventoryAdmin';
import OrdersAdmin from '@/components/admin/OrdersAdmin';
import StaffAdmin from '@/components/admin/StaffAdmin';
import CustomersAdmin from '@/components/admin/CustomersAdmin';
import SiteSettingsAdmin from '@/components/admin/SiteSettingsAdmin';
import ProductsAdmin from '@/components/admin/ProductsAdmin';
import ShippingAdmin from '@/components/admin/ShippingAdmin';
export default function Module() {
  const { module } = useParams<{ module: string }>();
  if (module === 'products') return <ProductsAdmin />;
  if (module === 'shipping_zones') return <ShippingAdmin />;
  if (module === 'orders') return <OrdersAdmin />;
  if (module === 'inventory') return <InventoryAdmin />;
  if (module === 'staff') return <StaffAdmin />;
  if (module === 'customers') return <CustomersAdmin />;
  if (module === 'site') return <SiteSettingsAdmin />;
  return <ResourceManager name={module} />;
}
