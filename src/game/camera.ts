export interface CameraViewport {
  width: number;
  height: number;
  padTop: number;
  padBottom: number;
}

export interface WorldBounds {
  width: number;
  height: number;
}

export interface CameraState {
  /** Multiplier relative to fitScale (1.0 = whole map fits in playable viewport) */
  zoom: number;
  /** World X coordinate at the center of the playable viewport */
  centerX: number;
  /** World Y coordinate at the center of the playable viewport */
  centerY: number;
}

export interface CameraTransform {
  fitScale: number;
  minZoom: number;
  maxZoom: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  playCenterX: number;
  playCenterY: number;
}

export function computeCameraBounds(
  viewport: CameraViewport,
  world: WorldBounds,
  coverMode = false
): { fitScale: number; minZoom: number; maxZoom: number; availW: number; availH: number } {
  const availW = Math.max(160, viewport.width);
  const availH = Math.max(160, viewport.height - viewport.padTop - viewport.padBottom);
  const fitScale = coverMode
    ? Math.max(availW / world.width, availH / world.height)
    : Math.min(availW / world.width, availH / world.height);

  // Ensure even narrow mobile phones can zoom in until 1 world px >= 1.15 CSS px
  const maxZoom = Math.min(4.8, Math.max(3.2, 1.18 / Math.max(0.05, fitScale)));
  return {
    fitScale,
    minZoom: 1,
    maxZoom,
    availW,
    availH,
  };
}

export function getInitialPlayCamera(
  viewport: CameraViewport,
  world: WorldBounds,
  goalY?: number
): CameraState {
  const isCompactMobile = viewport.width < 700 || viewport.height > viewport.width * 1.15;
  const { fitScale, maxZoom } = computeCameraBounds(viewport, world, false);

  // On desktop: show nearly the full grand cavern (1.08x) so players appreciate the scale and can zoom in smoothly.
  // On portrait/mobile phones: start zoomed in to a comfortable tactical scale so pads and orcs are crisp & easy to tap!
  const desiredWorldScale = isCompactMobile ? 0.36 : fitScale * 1.04;
  const initialZoom = Math.max(
    1,
    Math.min(maxZoom, isCompactMobile ? desiredWorldScale / Math.max(0.05, fitScale) : 1.04)
  );

  // On mobile, bias initial focus slightly toward the middle/lower half where the gate & main bastions sit
  const focusY = isCompactMobile && goalY !== undefined ? world.height * 0.56 : world.height * 0.5;
  return clampCamera(
    {
      zoom: initialZoom,
      centerX: world.width * 0.5,
      centerY: focusY,
    },
    viewport,
    world
  );
}

export function clampCamera(
  cam: CameraState,
  viewport: CameraViewport,
  world: WorldBounds,
  coverMode = false
): CameraState {
  const { fitScale, minZoom, maxZoom, availW, availH } = computeCameraBounds(
    viewport,
    world,
    coverMode
  );
  const zoom = Math.max(minZoom, Math.min(maxZoom, cam.zoom));
  const scale = fitScale * zoom;

  const visibleWorldW = availW / scale;
  const visibleWorldH = availH / scale;

  let centerX = cam.centerX;
  let centerY = cam.centerY;

  const panMargin = 70;
  if (visibleWorldW >= world.width) {
    centerX = world.width * 0.5;
  } else {
    const halfW = visibleWorldW * 0.5;
    centerX = Math.max(halfW - panMargin, Math.min(world.width - halfW + panMargin, centerX));
  }

  if (visibleWorldH >= world.height) {
    centerY = world.height * 0.5;
  } else {
    const halfH = visibleWorldH * 0.5;
    centerY = Math.max(halfH - panMargin, Math.min(world.height - halfH + panMargin, centerY));
  }

  return { zoom, centerX, centerY };
}

export function computeCameraTransform(
  cam: CameraState,
  viewport: CameraViewport,
  world: WorldBounds,
  coverMode = false
): CameraTransform {
  const clamped = clampCamera(cam, viewport, world, coverMode);
  const { fitScale, minZoom, maxZoom, availW, availH } = computeCameraBounds(
    viewport,
    world,
    coverMode
  );
  const scale = fitScale * clamped.zoom;
  const playCenterX = availW * 0.5;
  const playCenterY = viewport.padTop + availH * 0.5;
  const offsetX = playCenterX - clamped.centerX * scale;
  const offsetY = playCenterY - clamped.centerY * scale;

  return {
    fitScale,
    minZoom,
    maxZoom,
    scale,
    offsetX,
    offsetY,
    playCenterX,
    playCenterY,
  };
}

/**
 * Zooms smoothly while keeping the world coordinate currently under (screenX, screenY) pinned in place.
 */
export function zoomCameraAtPoint(
  cam: CameraState,
  viewport: CameraViewport,
  world: WorldBounds,
  nextZoom: number,
  screenX: number,
  screenY: number
): CameraState {
  const before = computeCameraTransform(cam, viewport, world, false);
  const worldX = (screenX - before.offsetX) / before.scale;
  const worldY = (screenY - before.offsetY) / before.scale;

  const clampedZoom = Math.max(before.minZoom, Math.min(before.maxZoom, nextZoom));
  const nextScale = before.fitScale * clampedZoom;

  const nextCenterX = worldX - (screenX - before.playCenterX) / nextScale;
  const nextCenterY = worldY - (screenY - before.playCenterY) / nextScale;

  return clampCamera(
    {
      zoom: clampedZoom,
      centerX: nextCenterX,
      centerY: nextCenterY,
    },
    viewport,
    world,
    false
  );
}

export function panCameraByScreenDelta(
  cam: CameraState,
  viewport: CameraViewport,
  world: WorldBounds,
  deltaScreenX: number,
  deltaScreenY: number
): CameraState {
  const tf = computeCameraTransform(cam, viewport, world, false);
  return clampCamera(
    {
      zoom: cam.zoom,
      centerX: cam.centerX - deltaScreenX / tf.scale,
      centerY: cam.centerY - deltaScreenY / tf.scale,
    },
    viewport,
    world,
    false
  );
}
