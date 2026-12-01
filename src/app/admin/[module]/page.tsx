'use client';
import { useParams } from 'next/navigation';
import ResourceManager from '@/components/admin/ResourceManager';
import InventoryAdmin from '@/components/admin/InventoryAdmin';
import OrdersAdmin from '@/components/admin/OrdersAdmin';
export default function Module() {
  const { module } = useParams<{ module: string }>();
  if (module === 'orders') return <OrdersAdmin />;
  if (module === 'inventory') return <InventoryAdmin />;
  if (module === 'procurement') return <ResourceManager name="procurement" />;
  return <ResourceManager name={module} />;
}
