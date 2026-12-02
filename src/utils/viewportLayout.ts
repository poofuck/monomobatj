export type ViewportLayoutMode = 'desktop' | 'landscape_compact' | 'portrait_compact';

export interface ViewportLayoutState {
  mode: ViewportLayoutMode;
  isCompact: boolean;
  isPortraitCompact: boolean;
  isLandscapeCompact: boolean;
  isSidebarLeft: boolean;
}

export const DESKTOP_MIN_WIDTH = 1024;
export const DESKTOP_MIN_HEIGHT = 560;

/**
 * Classifies the viewport into one of three gameplay shell layouts:
 * - desktop: standard wide & tall screen -> left sidebar + full square board
 * - landscape_compact: phone/small tablet in landscape -> slim left sidebar + maximal square board
 * - portrait_compact: phone/tablet in portrait -> slim draggable top player rail + edge-to-edge board
 */
export function resolveViewportLayout(width: number, height: number): ViewportLayoutState {
  const safeW = Number.isFinite(width) && width > 0 ? width : 1280;
  const safeH = Number.isFinite(height) && height > 0 ? height : 800;

  let mode: ViewportLayoutMode;
  if (safeW >= DESKTOP_MIN_WIDTH && safeH >= DESKTOP_MIN_HEIGHT) {
    mode = 'desktop';
  } else if (safeW > safeH) {
    mode = 'landscape_compact';
  } else {
    mode = 'portrait_compact';
  }

  return {
    mode,
    isCompact: mode !== 'desktop',
    isPortraitCompact: mode === 'portrait_compact',
    isLandscapeCompact: mode === 'landscape_compact',
    isSidebarLeft: mode === 'desktop' || mode === 'landscape_compact',
  };
}
