import type { Rect, Unit } from '../model/types';

export const POINTS_PER_INCH = 72;
export const MM_PER_INCH = 25.4;

/**
 * Converts millimeters to points using the canonical print conversion.
 */
export function mmToPt(value: number): number {
  return (value / MM_PER_INCH) * POINTS_PER_INCH;
}

/**
 * Converts points to millimeters using the canonical print conversion.
 */
export function ptToMm(value: number): number {
  return (value / POINTS_PER_INCH) * MM_PER_INCH;
}

/**
 * Converts a scalar into the internal point-based representation.
 */
export function toInternalUnits(value: number, unit: Unit): number {
  return unit === 'pt' ? value : mmToPt(value);
}

/**
 * Normalizes a geometric bounds tuple into points.
 */
export function rectToInternalUnits(bounds: Rect, unit: Unit): Rect {
  return bounds.map((value) => toInternalUnits(value, unit)) as Rect;
}
