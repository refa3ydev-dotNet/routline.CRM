"use client";

import React from 'react';
import { useParams, useRouter } from 'next/navigation';

// Legacy route kept only to redirect. `/settings/general/security` used to render a static page with a
// hard-coded address and dead password/passkey/logout buttons; the real flows live on their own pages.
export default function GeneralSettingsTabRedirect() {
  const params = useParams();
  const router = useRouter();
  const tab = (params.tab as string | undefined)?.toLowerCase();
  const target = tab === 'security' ? '/settings/personal-security' : '/settings/general';

  React.useEffect(() => {
    router.replace(target);
  }, [target, router]);

  return (
    <div role="status" className="p-8 text-[13px] text-muted-foreground">
      Redirecting to {target}…
    </div>
  );
}
