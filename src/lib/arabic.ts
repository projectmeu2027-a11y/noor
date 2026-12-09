const DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** Western digits to Arabic-Indic digits, the same on server and browser. */
export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => DIGITS[Number(d)] ?? d);
}
