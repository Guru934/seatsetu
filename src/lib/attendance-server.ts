import crypto from "crypto";

/**
 * Generates a permanent static entrance QR code bound to libraryId + secret.
 * Does NOT rotate daily so the owner can print & laminate the entrance poster once.
 * Regenerating the secret in Settings immediately invalidates the old poster.
 */
export function computeStaticAttendanceCode(
  libraryId: string,
  attendanceSecret: string
): string {
  return crypto
    .createHmac("sha256", attendanceSecret)
    .update(`seatsetu-static:${libraryId}`)
    .digest("hex")
    .slice(0, 12);
}

export function verifyStaticAttendanceCode(
  libraryId: string,
  attendanceSecret: string,
  providedCode: string
): boolean {
  const expected = computeStaticAttendanceCode(libraryId, attendanceSecret);
  if (!providedCode || providedCode.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(providedCode),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

export function generateAttendanceSecret(): string {
  return crypto.randomBytes(32).toString("hex");
}
