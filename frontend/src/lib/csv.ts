type CsvRow = readonly (string | null | undefined)[];

export function formatCsvRows(rows: readonly CsvRow[]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const cell = value ?? "";
          const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(cell) ? `'${cell}` : cell;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
}

export function downloadCsv(filename: string, rows: readonly CsvRow[]) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", formatCsvRows(rows)], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
