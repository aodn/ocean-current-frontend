import React from 'react';
import { Navigate, useSearchParams } from 'react-router';
import AppLayout from '@/layouts/AppLayout';
import ErrorContent from '@/errors/error-content/ErrorContent';
import { buildLandingUrl } from '@/configs/products/landing';

const ComingSoonPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  if (searchParams.get('product') === 'gliders') return <Navigate to={buildLandingUrl('gliders')} replace />;

  return (
    <AppLayout>
      <div className="max-w-8xl relative mx-auto mt-4 mb-4 flex w-full px-4 md:mb-9 md:min-h-200">
        <ErrorContent
          title="Coming soon"
          description="This page is not available in the new OceanCurrent website yet. Please check back later."
        />
      </div>
    </AppLayout>
  );
};

export default ComingSoonPage;
