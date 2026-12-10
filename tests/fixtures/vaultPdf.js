// A small, valid PDF with progressively wider pages so tests can verify render order.
module.exports = function vaultPdf(count) {
  const kids = Array.from({ length: count }, (_, i) => (i + 3) + ' 0 R');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count ' + count + ' /Kids [' + kids.join(' ') + '] >>'];
  kids.forEach((_, i) => objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + (10 + i) + ' 100] /Resources << >> >>'));
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (const [index, obj] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += (index + 1) + ' 0 obj\n' + obj + '\nendobj\n';
  }
  const xref = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  for (const offset of offsets) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  return Buffer.from(pdf + 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
};
