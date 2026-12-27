import Image from "next/image";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { BOOKING_STATUSES } from "@/lib/constants";
import type { UsageReport } from "@/lib/data/reports";

type ReportDocumentProps = {
  report: UsageReport;
  reportNumber: string;
  periodLabel: string;
  resourceLabel: string;
  trend: { label: string; count: number }[];
  generatedAt: Date;
  generatedBy: string;
};

// FR10.5 (PRD v2.21): dokumen laporan rasmi untuk cetakan / PDF, bukan salinan skrin Dashboard.
// Susun atur dokumen: kepala, blok maklumat, jadual bergaris, ringkasan di kanan, tandatangan, nota.
// Dirender tersembunyi di skrin dan hanya muncul semasa cetak (hidden print:block di halaman).
export async function ReportDocument({
  report,
  reportNumber,
  periodLabel,
  resourceLabel,
  trend,
  generatedAt,
  generatedBy,
}: ReportDocumentProps) {
  const t = await getTranslations("reportDoc");
  const tStatus = await getTranslations("status");
  const format = await getFormatter();

  const rows = [...report.rows].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const percent = (value: number | null) =>
    value === null ? "-" : format.number(value, { style: "percent", maximumFractionDigits: 1 });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  const tLoan = await getTranslations("reports.loanStates");
  const tMaintenance = await getTranslations("maintenance.statuses");
  const tType = await getTranslations("reports.resourceTypes");
  const hours = (value: number) => format.number(value, { maximumFractionDigits: 1 });
  const statusCounts = BOOKING_STATUSES.map((status) => ({
    status,
    count: rows.filter((row) => row.status === status).length,
  }));

  return (
    <article className="text-[11px] leading-snug text-black">
      {/* Kepala dokumen */}
      <header className="flex items-start justify-between gap-6">
        <div className="flex items-center gap-4">
          {/* Logo rasmi RAC (466x143), nisbah asal. Dimuat terus (bukan lazy) kerana dokumen
              tersembunyi di skrin; imej lazy tidak sempat dimuat sebelum dialog cetak dibuka. */}
          <Image
            src="/rac-logo.png"
            alt={t("logoAlt")}
            width={466}
            height={143}
            priority
            unoptimized
            style={{ height: 40, width: "auto" }}
          />
          <div className="border-l border-neutral-300 pl-4">
            <p className="text-base font-bold whitespace-nowrap">{t("org")}</p>
            <p className="mt-1 text-neutral-700">{t("system")}</p>
          </div>
        </div>
        <p className="text-xl font-bold tracking-wide whitespace-nowrap">{t("title")}</p>
      </header>

      {/* Blok maklumat: tempoh dan sumber di kiri, butiran laporan di kanan */}
      <section className="mt-8 grid grid-cols-3 gap-6">
        <InfoBlock label={t("period")}>{periodLabel}</InfoBlock>
        <InfoBlock label={t("resource")}>{resourceLabel}</InfoBlock>
        <dl className="grid grid-cols-[auto_auto] justify-end gap-x-4 gap-y-1">
          <dt className="text-right font-semibold">{t("reportNo")}</dt>
          <dd className="text-right">{reportNumber}</dd>
          <dt className="text-right font-semibold">{t("generatedOn")}</dt>
          <dd className="text-right tabular-nums">
            {format.dateTime(generatedAt, { day: "2-digit", month: "short", year: "numeric" })}
          </dd>
          <dt className="text-right font-semibold">{t("generatedBy")}</dt>
          <dd className="text-right">{generatedBy}</dd>
        </dl>
      </section>

      {/* Jadual utama: senarai tempahan */}
      <section className="mt-8">
        <h2 className="mb-2 text-xs font-bold">{t("bookingsTitle")}</h2>
        <table className="w-full border-collapse border border-neutral-400">
          <thead className="bg-neutral-100">
            <tr>
              <Th className="w-8 text-center">{t("colNo")}</Th>
              <Th>{t("colReference")}</Th>
              <Th>{t("colTitle")}</Th>
              <Th>{t("colRequester")}</Th>
              <Th>{t("colResource")}</Th>
              <Th>{t("colDateTime")}</Th>
              <Th>{t("colStatus")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <Td className="py-4 text-center text-neutral-600" colSpan={7}>
                  {t("noBookings")}
                </Td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.reference} className="break-inside-avoid">
                  <Td className="text-center tabular-nums">{index + 1}</Td>
                  <Td className="whitespace-nowrap font-mono">{row.reference}</Td>
                  <Td>{row.title}</Td>
                  <Td>
                    {row.requester}
                    {row.department && <span className="block text-neutral-600">{row.department}</span>}
                  </Td>
                  <Td>{row.resources}</Td>
                  <Td className="whitespace-nowrap tabular-nums">{dateTime(row.startAt)}</Td>
                  <Td className="whitespace-nowrap">{tStatus(row.status)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Ringkasan di kanan bawah jadual, baris terakhir ditebalkan */}
        <div className="ml-auto w-80 break-inside-avoid">
          <SummaryRow label={t("conflictAttempts")} value={format.number(report.conflictAttempts)} />
          <SummaryRow label={t("conflictRate")} value={percent(report.conflictRate)} />
          <SummaryRow
            label={t("avgApproval")}
            value={
              report.averageApprovalHours === null
                ? "-"
                : t("hours", { value: format.number(report.averageApprovalHours, { maximumFractionDigits: 1 }) })
            }
          />
          <SummaryRow label={t("cancellationRate")} value={percent(report.cancellationRate)} />
          <div className="mt-1 flex items-center justify-between border-t border-neutral-400 bg-neutral-100 px-2 py-2">
            <span className="text-sm font-bold">{t("total")}</span>
            <span className="text-base font-bold tabular-nums">{format.number(report.totalBookings)}</span>
          </div>
        </div>
      </section>

      {/* Jadual sokongan: ikut status, sumber paling kerap, trend bulanan */}
      <section className="mt-8 grid grid-cols-3 gap-4 break-inside-avoid">
        <SmallTable
          title={t("statusTitle")}
          headers={[t("colStatus"), t("colCount")]}
          rows={statusCounts.map((entry) => [tStatus(entry.status), format.number(entry.count)])}
          empty={t("noData")}
        />
        <SmallTable
          title={t("topTitle")}
          headers={[t("colResource"), t("colCount")]}
          rows={report.topResources.map((entry) => [entry.label, format.number(entry.count)])}
          empty={t("noData")}
        />
        <SmallTable
          title={t("trendTitle")}
          headers={[t("colMonth"), t("colCount")]}
          rows={trend.map((entry) => [entry.label, format.number(entry.count)])}
          empty={t("noData")}
        />
      </section>

      {/* Tandatangan */}
      {/* PRD v2.27 (PQ10, PQ25): penggunaan sumber, pinjaman dan pemulangan, penyelenggaraan */}
      <DocTable
        title={t("usageTitle")}
        headers={[t("colResource"), t("colType"), t("colBookings"), t("colHours"), t("colUnits"), t("colMaintenance")]}
        numericFrom={2}
        empty={t("noData")}
        rows={report.resourceUsage.map((row) => [
          row.bookings === 0 ? `${row.label} (${t("unused")})` : row.label,
          tType(row.type),
          format.number(row.bookings),
          hours(row.hours),
          row.type === "equipment" ? format.number(row.units) : "-",
          format.number(row.maintenanceCount),
        ])}
      />
      <DocTable
        title={t("loansTitle")}
        headers={[t("colReference"), t("colBorrower"), t("colEquipment"), t("colBorrowed"), t("colDue"), t("colReturned"), t("colStatus")]}
        empty={t("noLoans")}
        rows={report.loans.map((loan) => [
          loan.reference,
          loan.borrower,
          `${loan.equipment} x${loan.quantity}`,
          dateTime(loan.startAt),
          dateTime(loan.dueAt),
          loan.returnedAt ? dateTime(loan.returnedAt) : "-",
          tLoan(loan.state),
        ])}
      />
      <DocTable
        title={t("maintenanceTitle")}
        headers={[t("colResource"), t("colPeriod"), t("colReason"), t("colStatus"), t("colCancelled")]}
        empty={t("noMaintenance")}
        rows={report.maintenance.map((row) => [
          row.label,
          `${dateTime(row.startAt)} – ${dateTime(row.endAt)}`,
          row.reason,
          tMaintenance(row.status),
          format.number(row.cancelledBookings),
        ])}
      />

      <section className="mt-12 grid grid-cols-2 gap-16 break-inside-avoid">
        <Signature label={t("preparedBy")} name={generatedBy} nameLabel={t("nameLine")} dateLabel={t("dateLine")} />
        <Signature label={t("verifiedBy")} name="" nameLabel={t("nameLine")} dateLabel={t("dateLine")} />
      </section>

      {/* Nota */}
      <footer className="mt-12 break-inside-avoid">
        <p className="font-bold">{t("notesTitle")}</p>
        <p className="mt-1">{t("note1")}</p>
        <p>{t("note2")}</p>
      </footer>
    </article>
  );
}

function InfoBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-bold">{label}</p>
      <p className="mt-1">{children}</p>
    </div>
  );
}

function Th({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <th className={`border border-neutral-400 px-2 py-1.5 text-left font-bold uppercase ${className}`}>{children}</th>
  );
}

function Td({ className = "", colSpan, children }: { className?: string; colSpan?: number; children: ReactNode }) {
  return (
    <td colSpan={colSpan} className={`border border-neutral-400 px-2 py-1.5 align-top ${className}`}>
      {children}
    </td>
  );
}

function DocTable({
  title,
  headers,
  rows,
  empty,
  numericFrom,
}: {
  title: string;
  headers: string[];
  rows: string[][];
  empty: string;
  // Lajur dari indeks ini dijajar kanan (nombor)
  numericFrom?: number;
}) {
  const isNumeric = (index: number) => numericFrom !== undefined && index >= numericFrom;
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-xs font-bold">{title}</h2>
      <table className="w-full border-collapse border border-neutral-400">
        <thead className="bg-neutral-100">
          <tr>
            {headers.map((header, index) => (
              <Th key={header} className={isNumeric(index) ? "text-right" : ""}>
                {header}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <Td className="text-neutral-600" colSpan={headers.length}>
                {empty}
              </Td>
            </tr>
          ) : (
            rows.map((cells, rowIndex) => (
              <tr key={rowIndex} className="break-inside-avoid">
                {cells.map((cell, index) => (
                  <Td key={index} className={isNumeric(index) ? "text-right tabular-nums" : ""}>
                    {cell}
                  </Td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-2 py-1">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function SmallTable({
  title,
  headers,
  rows,
  empty,
}: {
  title: string;
  headers: [string, string];
  rows: string[][];
  empty: string;
}) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-bold">{title}</h2>
      <table className="w-full border-collapse border border-neutral-400">
        <thead className="bg-neutral-100">
          <tr>
            <Th>{headers[0]}</Th>
            <Th className="w-16 text-right">{headers[1]}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <Td className="text-neutral-600" colSpan={2}>
                {empty}
              </Td>
            </tr>
          ) : (
            rows.map(([label, value]) => (
              <tr key={label}>
                <Td>{label}</Td>
                <Td className="text-right tabular-nums">{value}</Td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Signature({
  label,
  name,
  nameLabel,
  dateLabel,
}: {
  label: string;
  name: string;
  nameLabel: string;
  dateLabel: string;
}) {
  return (
    <div>
      <p className="font-bold">{label}</p>
      <div className="mt-12 border-b border-black" />
      <p className="mt-1">
        {nameLabel} {name}
      </p>
      <p className="mt-1">{dateLabel}</p>
    </div>
  );
}
