declare module 'magvar' {
  export function magvar(
    latitude: number,
    longitude: number,
    altitudeKm?: number,
    when?: number | Date
  ): number;

  export function magneticField(
    latitude: number,
    longitude: number,
    altitudeKm?: number,
    when?: number | Date
  ): {
    declination: number;
    inclination: number;
    intensity: number;
    horizontalIntensity: number;
    verticalIntensity: number;
    northIntensity: number;
    eastIntensity: number;
  };
}
