import { lazy, Suspense } from 'react';
import { useTheme } from '../context/ThemeContext';

const HoverTranslate = lazy(() => import('./HoverTranslate'));

export default function HoverTranslateGate() {
  const { hoverTranslateEnabled } = useTheme();
  if (!hoverTranslateEnabled) return null;
  return (
    <Suspense fallback={null}>
      <HoverTranslate />
    </Suspense>
  );
}
