import "server-only";

// FR1.9 (PRD v2.23): cookie penanda sesi pemulihan. Diset oleh /auth/confirm selepas token reset sah,
// bernilai id pengguna, supaya /reset-password hanya boleh digunakan melalui pautan emel dan bukan
// sebagai "tukar kata laluan" biasa untuk sesi log masuk (tukar kata laluan dari Profil di luar skop).
export const RECOVERY_COOKIE = "rac_recovery";
export const RECOVERY_COOKIE_MAX_AGE_SECONDS = 15 * 60;

// Had permintaan emel reset bagi setiap akaun (sekali seminit)
export const RESET_REQUEST_INTERVAL_MS = 60_000;
