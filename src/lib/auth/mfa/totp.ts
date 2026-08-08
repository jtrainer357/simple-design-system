/**
 * TOTP (Time-based One-Time Password) MFA Infrastructure
 * Implements RFC 6238 TOTP for two-factor authentication.
 *
 * HIPAA Security Considerations:
 * - TOTP secrets stored encrypted at rest in database
 * - Backup codes are single-use and hashed
 * - Clock drift tolerance of ±1 window (30 seconds each side)
 */

import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

/** Configuration for TOTP generation */
const TOTP_CONFIG = {
  issuer: "Tebra Mental Health",
  algorithm: "SHA1",
  digits: 6,
  period: 30, // seconds
} as const;

/** Backup code configuration */
const BACKUP_CODE_CONFIG = {
  count: 10,
  length: 8,
  charset: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", // Exclude ambiguous chars (0,O,1,I,L)
} as const;

/**
 * Generate a new TOTP secret for a user.
 * @param email - User's email address (used as account label)
 * @returns Object containing the base32-encoded secret and otpauth URI
 */
export function generateTOTPSecret(email: string): { secret: string; uri: string } {
  // Generate a random secret (20 bytes = 160 bits, recommended for SHA1)
  const secret = new OTPAuth.Secret({ size: 20 });

  const totp = new OTPAuth.TOTP({
    issuer: TOTP_CONFIG.issuer,
    label: email,
    algorithm: TOTP_CONFIG.algorithm,
    digits: TOTP_CONFIG.digits,
    period: TOTP_CONFIG.period,
    secret,
  });

  return {
    secret: secret.base32,
    uri: totp.toString(),
  };
}

/**
 * Generate a QR code data URL from a TOTP URI.
 * The QR code can be scanned by authenticator apps.
 *
 * @param uri - The otpauth:// URI to encode
 * @returns Promise resolving to a data URL (data:image/png;base64,...)
 */
export async function generateQRCode(uri: string): Promise<string> {
  try {
    const dataUrl = await QRCode.toDataURL(uri, {
      errorCorrectionLevel: "M",
      type: "image/png",
      width: 250,
      margin: 2,
      color: {
        dark: "#1A1A1A",
        light: "#FFFFFF",
      },
    });
    return dataUrl;
  } catch (error) {
    console.error("[MFA] Failed to generate QR code:", error);
    throw new Error("Failed to generate QR code");
  }
}

/**
 * Verify a TOTP code against a stored secret.
 * Allows for ±1 window clock drift (90 second total window).
 *
 * @param secret - The base32-encoded TOTP secret
 * @param code - The 6-digit code from the user
 * @returns True if the code is valid, false otherwise
 */
export function verifyTOTPCode(secret: string, code: string): boolean {
  // Normalize the code (remove spaces, ensure string)
  const normalizedCode = code.replace(/\s/g, "").trim();

  // Validate format
  if (!/^\d{6}$/.test(normalizedCode)) {
    return false;
  }

  try {
    const totp = new OTPAuth.TOTP({
      issuer: TOTP_CONFIG.issuer,
      algorithm: TOTP_CONFIG.algorithm,
      digits: TOTP_CONFIG.digits,
      period: TOTP_CONFIG.period,
      secret: OTPAuth.Secret.fromBase32(secret),
    });

    // Validate with window of ±1 (allows 30 sec clock drift each direction)
    const delta = totp.validate({ token: normalizedCode, window: 1 });

    // delta is null if invalid, or the time step difference if valid
    return delta !== null;
  } catch (error) {
    console.error("[MFA] TOTP verification error:", error);
    return false;
  }
}

/**
 * Generate a set of single-use backup codes.
 * These can be used if the user loses access to their authenticator app.
 *
 * @returns Array of backup codes (10 codes, 8 characters each)
 */
export function generateBackupCodes(): string[] {
  const codes: string[] = [];
  const { count, length, charset } = BACKUP_CODE_CONFIG;

  for (let i = 0; i < count; i++) {
    let code = "";
    const randomValues = crypto.getRandomValues(new Uint8Array(length));

    for (let j = 0; j < length; j++) {
      code += charset[randomValues[j] % charset.length];
    }

    // Format as XXXX-XXXX for readability
    codes.push(`${code.slice(0, 4)}-${code.slice(4, 8)}`);
  }

  return codes;
}

/**
 * Hash a backup code for secure storage.
 * Uses SHA-256 for fast comparison.
 *
 * @param code - The backup code to hash
 * @returns Promise resolving to the hex-encoded hash
 */
export async function hashBackupCode(code: string): Promise<string> {
  // Normalize: remove dashes, uppercase
  const normalized = code.replace(/-/g, "").toUpperCase();

  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Hash all backup codes for storage.
 *
 * @param codes - Array of plain text backup codes
 * @returns Promise resolving to array of hashed codes
 */
export async function hashAllBackupCodes(codes: string[]): Promise<string[]> {
  return Promise.all(codes.map(hashBackupCode));
}

/**
 * Verify a backup code against stored hashes.
 * If valid, returns the remaining codes (with the used one removed).
 *
 * @param storedHashes - Array of hashed backup codes from database
 * @param code - The code entered by the user
 * @returns Object with validity and remaining codes (if valid)
 */
export async function verifyBackupCode(
  storedHashes: string[],
  code: string
): Promise<{ valid: boolean; remaining: string[] }> {
  // Hash the input code
  const codeHash = await hashBackupCode(code);

  // Find matching hash
  const matchIndex = storedHashes.findIndex((hash) => hash === codeHash);

  if (matchIndex === -1) {
    return { valid: false, remaining: storedHashes };
  }

  // Remove the used code and return remaining
  const remaining = [
    ...storedHashes.slice(0, matchIndex),
    ...storedHashes.slice(matchIndex + 1),
  ];

  return { valid: true, remaining };
}

/**
 * Format the TOTP secret for manual entry (in groups of 4).
 *
 * @param secret - The base32 secret
 * @returns Formatted secret for display
 */
export function formatSecretForDisplay(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

/**
 * Type definitions for MFA data structures
 */
export interface MFASetupData {
  secret: string;
  uri: string;
  qrCodeDataUrl: string;
  backupCodes: string[];
}

export interface UserMFARecord {
  id: string;
  userId: string;
  totpSecret: string;
  backupCodeHashes: string[];
  isEnabled: boolean;
  enabledAt: string | null;
  lastVerifiedAt: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Maximum failed attempts before lockout */
export const MAX_MFA_ATTEMPTS = 5;

/** Lockout duration in milliseconds (15 minutes) */
export const MFA_LOCKOUT_DURATION_MS = 15 * 60 * 1000;

/**
 * Check if an MFA account is currently locked.
 *
 * @param lockedUntil - ISO timestamp of lock expiration, or null
 * @returns True if account is locked, false otherwise
 */
export function isAccountLocked(lockedUntil: string | null): boolean {
  if (!lockedUntil) return false;
  return new Date(lockedUntil) > new Date();
}

/**
 * Calculate remaining lockout time in minutes.
 *
 * @param lockedUntil - ISO timestamp of lock expiration
 * @returns Minutes remaining, or 0 if not locked
 */
export function getLockoutMinutesRemaining(lockedUntil: string | null): number {
  if (!lockedUntil) return 0;

  const remaining = new Date(lockedUntil).getTime() - Date.now();
  if (remaining <= 0) return 0;

  return Math.ceil(remaining / 60000);
}
