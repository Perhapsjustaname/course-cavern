'use client';

import { Button } from '@/components/button';

export function PrintButton() {
  return (
    <Button type="button" variant="tonal" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
