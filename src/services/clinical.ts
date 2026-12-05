import type { Severity } from "../types";
export function anemiaThreshold(weeks: number) {
  return weeks >= 13 && weeks <= 27 ? 10.5 : weeks === 0 ? 12 : 11;
}
export function anemiaSeverity(hb: number, weeks: number): Severity {
  return hb < (weeks === 0 ? 8 : 7)
    ? "red"
    : hb < anemiaThreshold(weeks)
      ? "yellow"
      : "green";
}
export function fastBreathingThreshold(months: number) {
  return months < 2 ? 60 : months < 12 ? 50 : 40;
}
