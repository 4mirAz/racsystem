import { DAY_END_MINUTES, DAY_START_MINUTES } from "@/lib/calendar-view";
import { type LocalDate, localToInstant } from "@/lib/datetime";
import type { CalendarEvent } from "@/lib/types";

export type PositionedEvent = {
  event: CalendarEvent;
  startMinutes: number; // dipotong ke 07:00 hingga 21:00
  endMinutes: number;
  lane: number;
  laneCount: number;
};

// Blok bertindih (equipment) disusun dalam lorong sebelah-menyebelah. Bilik biasanya satu lorong (BR4).
export function layoutDayEvents(events: CalendarEvent[], day: LocalDate): PositionedEvent[] {
  const dayStart = localToInstant(day, DAY_START_MINUTES).getTime();
  const dayEnd = localToInstant(day, DAY_END_MINUTES).getTime();

  const clipped = events
    .map((event) => {
      const start = Math.max(new Date(event.startAt).getTime(), dayStart);
      const end = Math.min(new Date(event.endAt).getTime(), dayEnd);
      return { event, start, end };
    })
    .filter(({ start, end }) => end > start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const positioned: PositionedEvent[] = [];
  let cluster: { lane: number; end: number; index: number }[] = [];
  let clusterEnd = -Infinity;

  const closeCluster = () => {
    const laneCount = Math.max(1, ...cluster.map((entry) => entry.lane + 1));
    cluster.forEach((entry) => {
      positioned[entry.index].laneCount = laneCount;
    });
    cluster = [];
  };

  clipped.forEach(({ event, start, end }) => {
    if (start >= clusterEnd) closeCluster();

    const usedLanes = new Set(cluster.filter((entry) => entry.end > start).map((entry) => entry.lane));
    let lane = 0;
    while (usedLanes.has(lane)) lane += 1;

    positioned.push({
      event,
      startMinutes: DAY_START_MINUTES + (start - dayStart) / 60_000,
      endMinutes: DAY_START_MINUTES + (end - dayStart) / 60_000,
      lane,
      laneCount: 1,
    });
    cluster.push({ lane, end, index: positioned.length - 1 });
    clusterEnd = Math.max(clusterEnd, end);
  });
  closeCluster();

  return positioned;
}
