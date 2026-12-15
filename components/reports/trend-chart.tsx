import { getFormatter, getTranslations } from "next-intl/server";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Satu siri, jadi tiada legenda (tajuk menamakan siri). Jadual sr-only untuk pembaca skrin.
export async function TrendChart({
  data,
}: {
  data: { month: string; count: number }[];
}) {
  const t = await getTranslations("reports");
  const format = await getFormatter();
  const max = Math.max(1, ...data.map((point) => point.count));
  const monthLabel = (month: string, style: "short" | "long") => {
    const [year, monthNumber] = month.split("-").map(Number);
    return format.dateTime(new Date(Date.UTC(year, monthNumber - 1, 15)), {
      month: style,
      year: style === "long" ? "numeric" : undefined,
    });
  };

  return (
    <div>
      <div
        className="flex h-44 items-end gap-0.5 border-b border-border"
        aria-hidden
      >
        {data.map((point) => (
          <Tooltip key={point.month}>
            <TooltipTrigger
              render={
                <div className="flex h-full flex-1 items-end justify-center px-2 sm:px-4">
                  <div
                    data-reveal="bar"
                    className="w-full max-w-12 rounded-t bg-primary"
                    style={{
                      height: `${Math.max(point.count === 0 ? 0 : 2, (point.count / max) * 100)}%`,
                    }}
                  />
                </div>
              }
            />
            <TooltipContent>
              {t("barLabel", {
                month: monthLabel(point.month, "long"),
                count: point.count,
              })}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div
        className="mt-2 flex gap-0.5 text-xs text-muted-foreground"
        aria-hidden
      >
        {data.map((point) => (
          <span key={point.month} className="flex-1 text-center">
            {monthLabel(point.month, "short")}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t("trend")}</caption>
        <tbody>
          {data.map((point) => (
            <tr key={point.month}>
              <th scope="row">{monthLabel(point.month, "long")}</th>
              <td>{point.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
