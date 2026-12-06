import React from 'react';
import { getSimpelSdmLayanan } from '@/lib/actions';
import { SimpelSdmCatalogClient } from './SimpelSdmCatalogClient';

export const dynamic = 'force-dynamic';

export default async function SIMPELSDMPage() {
  const initialData = await getSimpelSdmLayanan();
  return <SimpelSdmCatalogClient initialData={initialData} />;
}