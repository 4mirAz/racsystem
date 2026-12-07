// Nilai untuk kunci booking.durationValue, contoh "2 jam 30 minit" / "2 hours 30 minutes"
export function durationValues(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return { hours, minutes, both: hours > 0 && minutes > 0 ? "yes" : "no" };
}
