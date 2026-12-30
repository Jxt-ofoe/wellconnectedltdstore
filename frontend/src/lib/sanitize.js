const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
};

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"'`]/g, (char) => HTML_ESCAPE_MAP[char]);
}

export function openSafePrintWindow(title, bodyStyles, bodyMarkup) {
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) return false;

  const safeTitle = escapeHtml(title);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>${safeTitle}</title>
  <style>${bodyStyles}</style>
</head>
<body>
${bodyMarkup}
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  setTimeout(() => {
    try {
      printWindow.focus();
      printWindow.print();
    } catch {
      // User may have closed the window before printing started
    }
  }, 250);

  return true;
}
