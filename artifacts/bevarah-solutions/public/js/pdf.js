// Draws certificates and offer letters as PDFs, in the browser.
window.BevarahPdf = (function () {
  const NAVY = [27, 33, 64], VIOLET = [90, 55, 192], GREY = [86, 92, 122], LINE = [195, 199, 218];
  const COMPANY = 'Bevarah Solutions Private Limited';
  const fonts = {};
  let logo = null; // the built-in logo, used unless another is uploaded in Settings

  async function loadLogo() {
    if (logo) return;
    const res = await fetch('/img/logo.png');
    if (!res.ok) throw new Error('Logo file missing');
    const blob = await res.blob();
    logo = await new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result); r.onerror = () => fail(new Error('Logo could not be read'));
      r.readAsDataURL(blob);
    });
  }

  async function loadFonts() {
    const files = { 'manrope-400': 'normal', 'manrope-700': 'bold', 'grotesk-700': 'display' };
    await Promise.all(Object.entries(files).map(async ([file, key]) => {
      if (fonts[key]) return;
      const res = await fetch('/fonts/' + file + '.ttf');
      if (!res.ok) throw new Error('Font file missing: ' + file);
      const bytes = new Uint8Array(await res.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      fonts[key] = btoa(bin);
    }));
  }

  function newDoc(orientation) {
    const doc = new window.jspdf.jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
    Object.keys(fonts).forEach((key) => {
      doc.addFileToVFS(key + '.ttf', fonts[key]);
      doc.addFont(key + '.ttf', key, 'normal');
    });
    return doc;
  }

  const date = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN',
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/ /g, '\u00a0');
  const verifyUrl = (code) => window.BEVARAH.siteUrl.replace(/\/+$/, '') + '/verify?id=' + encodeURIComponent(code);

  function text(doc, str, x, y, font, size, color, opts) {
    doc.setFont(font, 'normal'); doc.setFontSize(size); doc.setTextColor(...color);
    doc.text(str, x, y, opts || {});
  }
  function fitSize(doc, str, font, size, min, width) {
    doc.setFont(font, 'normal');
    for (; size > min; size -= 0.5) { doc.setFontSize(size); if (doc.getTextWidth(str) <= width) break; }
    return size;
  }
  // Places a picture inside a box without stretching it. align: 'left' and the bottom edge.
  function picture(doc, data, x, y, w, h) {
    const p = doc.getImageProperties(data);
    const k = Math.min(w / p.width, h / p.height);
    doc.addImage(data, p.fileType, x, y + h - p.height * k, p.width * k, p.height * k, undefined, 'FAST');
  }
  function qr(doc, code, x, y, size) {
    const q = window.qrcode(0, 'M');
    q.addData(verifyUrl(code)); q.make();
    const n = q.getModuleCount(), quiet = 4, cell = size / (n + quiet * 2);
    doc.setFillColor(255, 255, 255); doc.rect(x, y, size, size, 'F');
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!q.isDark(r, c)) continue;
        let run = 1;
        while (c + run < n && q.isDark(r, c + run)) run++;
        doc.rect(x + (c + quiet) * cell, y + (r + quiet) * cell, run * cell, cell + 0.02, 'F');
        c += run;
      }
    }
  }
  function brand(doc, s, x, y, w, h) {
    picture(doc, s.logo || logo, x, y, w, h);
  }
  function signature(doc, s, x, y) {
    if (s.signature) picture(doc, s.signature, x, y - 19, 50, 17);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(x, y, x + 62, y);
    text(doc, s.signatory_name, x, y + 6, 'bold', 11, NAVY);
    text(doc, s.signatory_title, x, y + 11, 'normal', 10, GREY);
  }

  function certificate(doc, d, s) {
    const workshop = d.doc_type === 'workshop_certificate';
    const bandX = 225, left = 22, width = bandX - left - 18;
    doc.setFillColor(...NAVY); doc.rect(bandX, 0, 297 - bandX, 210, 'F');
    brand(doc, s, left, 12, 60, 32);

    const title = workshop ? (d.award === 'participation' ? 'Certificate of Participation' : 'Certificate of Completion')
                           : 'Internship Certificate';
    text(doc, title, left, 62, 'display', 32, NAVY);
    text(doc, 'This certifies that', left, 77, 'normal', 13, GREY);
    text(doc, d.person_name, left, 92, 'display', fitSize(doc, d.person_name, 'display', 30, 12, width), VIOLET);

    const what = workshop
      ? (d.award === 'participation' ? 'took part in the ' : 'successfully completed the ') + d.program + ' workshop'
      : 'successfully completed an internship in ' + d.program;
    const when = d.start_date === d.end_date ? ' on ' + date(d.start_date)
      : ' from ' + date(d.start_date) + ' to ' + date(d.end_date);
    const lines = [(d.college ? 'of ' + d.college + ', ' : '') + what + ' with ' + COMPANY + when + '.'];
    const facts = ['Mode: ' + d.mode];
    if (d.hours) facts.push('Duration: ' + Number(d.hours) + ' hours');
    if (d.grade) facts.push('Grade: ' + d.grade);

    doc.setFont('normal', 'normal'); doc.setFontSize(14);
    const body = doc.splitTextToSize(lines[0], width);
    text(doc, body, left, 105, 'normal', 14, NAVY, { lineHeightFactor: 1.5 });
    text(doc, facts.join('     '), left, 105 + body.length * 7.4 + 5, 'bold', 12, NAVY);

    signature(doc, s, left, 174);
    text(doc, 'Issued on', left + 100, 174 + 6, 'normal', 10, GREY);
    text(doc, date(d.issue_date), left + 100, 174 + 11, 'bold', 11, NAVY);
    const reg = COMPANY + (s.cin ? '  |  CIN ' + s.cin : '');
    text(doc, reg, left, 199, 'normal', 8.5, GREY);

    const cx = bandX + (297 - bandX) / 2;
    text(doc, 'Check this certificate', cx, 66, 'display', 15, [255, 255, 255], { align: 'center' });
    qr(doc, d.code, cx - 24, 74, 48);
    text(doc, 'Scan the code, or enter this ID at', cx, 132, 'normal', 9.5, [223, 226, 240], { align: 'center' });
    text(doc, window.BEVARAH.siteUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '') + '/verify', cx, 137.5, 'normal', 9.5, [223, 226, 240], { align: 'center' });
    text(doc, d.code, cx, 148, 'bold', 12, [255, 255, 255], { align: 'center' });
  }

  function offerLetter(doc, d, s) {
    const left = 22, width = 166;
    brand(doc, s, left, 11, 52, 25);
    text(doc, COMPANY, 188, 20, 'bold', 10, NAVY, { align: 'right' });
    doc.setFont('normal', 'normal'); doc.setFontSize(8.5);
    const head = [];
    if (s.cin) head.push('CIN ' + s.cin);
    if (s.address) head.push(...doc.splitTextToSize(s.address.replace(/\s*\n\s*/g, ', '), 88));
    head.push([s.phone, 'hello@bevarahsolutions.com'].filter(Boolean).join('  |  '));
    text(doc, head, 188, 25, 'normal', 8.5, GREY, { align: 'right', lineHeightFactor: 1.4 });
    let y = Math.max(42, 27 + head.length * 4.3);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(left, y, 188, y);

    y += 10;
    text(doc, 'Date: ' + date(d.issue_date), left, y, 'normal', 11, NAVY);
    text(doc, 'Reference: ' + d.code, 188, y, 'normal', 11, NAVY, { align: 'right' });
    y += 14;
    text(doc, 'Internship offer', left, y, 'display', 22, NAVY);
    y += 11;
    const para = (str) => {
      doc.setFont('normal', 'normal'); doc.setFontSize(11);
      const l = doc.splitTextToSize(str, width);
      text(doc, l, left, y, 'normal', 11, NAVY, { lineHeightFactor: 1.45 });
      y += l.length * 5.65 + 3.5;
    };
    para('Dear ' + d.person_name + ',');
    para('We are pleased to offer you an internship in ' + d.program + ' with ' + COMPANY + '. The details are below.');

    const rows = [['Internship', d.program], ['Start date', date(d.start_date)], ['End date', date(d.end_date)],
      ['Mode', d.mode], ['Stipend', d.stipend || 'Unpaid'], ['Fee payable by you', d.fee || 'None']];
    if (d.college) rows.splice(1, 0, ['College', d.college]);
    rows.forEach(([label, value]) => {
      doc.setFont('bold', 'normal'); doc.setFontSize(11);
      const l = doc.splitTextToSize(value, width - 52);
      text(doc, label, left, y + 2, 'normal', 11, GREY);
      text(doc, l, left + 52, y + 2, 'bold', 11, NAVY, { lineHeightFactor: 1.4 });
      y += l.length * 5.4 + 2.6;
      doc.line(left, y, 188, y);
      y += 3.6;
    });
    y += 4;
    para('You will work on assigned tasks with guidance from our team. Please keep company and customer information confidential during and after the internship.');
    para('You will receive an internship certificate once you have completed the assigned work and attendance. This letter is an internship offer and does not promise a job.');
    para('To accept, please sign below and return a copy to hello@bevarahsolutions.com before the start date.');

    y = Math.max(y + 22, 226);
    signature(doc, s, left, y);
    doc.line(100, y, 148, y);
    text(doc, 'Accepted by', 100, y + 6, 'normal', 10, GREY);
    text(doc, 'Signature and date', 100, y + 11, 'normal', 10, GREY);
    qr(doc, d.code, 162, y - 14, 26);
    text(doc, 'Scan to verify', 175, y + 16, 'normal', 8.5, GREY, { align: 'center' });
  }

  // docs: rows from the database. Returns one PDF holding all of them.
  async function build(docs, settings) {
    await Promise.all([loadFonts(), loadLogo()]);
    const side = (d) => (d.doc_type === 'offer_letter' ? 'portrait' : 'landscape');
    const doc = newDoc(side(docs[0]));
    docs.forEach((d, i) => {
      if (i) doc.addPage('a4', side(d));
      (d.doc_type === 'offer_letter' ? offerLetter : certificate)(doc, d, settings);
    });
    doc.setProperties({ title: docs.length === 1 ? docs[0].code : 'Bevarah documents', author: COMPANY });
    return doc;
  }
  return { build };
})();
