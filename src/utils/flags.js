export function countryCodeToFlag(value) {
  const code = String(value || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return value || "📍";
  return String.fromCodePoint(
    ...code.split("").map((letter) => 127397 + letter.charCodeAt())
  );
}
