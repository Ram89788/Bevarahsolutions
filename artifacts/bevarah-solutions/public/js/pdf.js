// Draws certificates and offer letters as PDFs, in the browser.
window.BevarahPdf = (function () {
  const GREY = [86, 92, 122];
  const COMPANY = 'Bevarah Solutions Private Limited';
  const fonts = {};
  const art = {};

  async function loadArt() {
    const files = { background: '/img/certificate-bg.jpg', symbol: '/img/symbol.png' };
    await Promise.all(Object.entries(files).map(async ([key, path]) => {
      if (art[key]) return;
      const res = await fetch(path);
      if (!res.ok) throw new Error('Certificate artwork is missing: ' + path);
      const blob = await res.blob();
      art[key] = await new Promise((done, fail) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result); reader.onerror = () => fail(new Error('Certificate artwork could not be read'));
        reader.readAsDataURL(blob);
      });
    }));
  }

  async function loadFonts() {
    const files = { 'montserrat-400': 'normal', 'montserrat-700': 'bold' };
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
  const BLUE = [11, 55, 199], INK = [15, 23, 52], TITLE = [0, 49, 104];
  const CENTER = 105, LEFT = 15, RIGHT = 196;
  const UDYAM = 'UDYAM-AP-09-0074724';

  // Writes text with **bold** parts, wrapped to the width. Returns the y of the next line.
  function rich(doc, str, x, y, width, size, lead) {
    const words = [];
    str.split('**').forEach((part, i) => part.split(/( )/).filter(Boolean).forEach((w) => words.push([w, i % 2 ? 'bold' : 'normal'])));
    // Join pieces that have no space between them, such as a bold word and its full stop.
    const units = []; let unit = [];
    words.forEach((w) => { if (w[0] === ' ') { if (unit.length) units.push(unit); unit = []; } else unit.push(w); });
    if (unit.length) units.push(unit);
    const wide = (font, t) => { doc.setFont(font, 'normal'); doc.setFontSize(size); return doc.getTextWidth(t); };
    const space = wide('normal', ' ');
    let cx = x;
    units.forEach((u) => {
      const w = u.reduce((n, [t, font]) => n + wide(font, t), 0);
      if (cx > x && cx + w > x + width) { cx = x; y += lead; }
      u.forEach(([t, font]) => { text(doc, t, cx, y, font, size, INK); cx += wide(font, t); });
      cx += space;
    });
    return y + lead;
  }

  function base(doc, s, logoY, logoH) {
    doc.addImage(art.background, 'JPEG', 0, 0, 210, 297, 'bg', 'FAST');
    if (s.logo) {
      const p = doc.getImageProperties(s.logo), k = Math.min(70 / p.width, logoH / p.height);
      doc.addImage(s.logo, p.fileType, CENTER - p.width * k / 2, logoY, p.width * k, p.height * k, undefined, 'FAST');
    } else {
      const w = logoH * 466 / 551;
      doc.addImage(art.symbol, 'PNG', CENTER - w / 2, logoY, w, logoH, 'symbol', 'FAST');
    }
  }
  function signature(doc, s, y) {
    const cx = 160;
    if (s.signature) picture(doc, s.signature, 130, y - 16, 60, 15);
    doc.setDrawColor(70, 76, 105); doc.setLineWidth(0.35); doc.line(128, y, 192, y);
    text(doc, s.signatory_name, cx, y + 5, 'bold', 11, INK, { align: 'center' });
    text(doc, s.signatory_title, cx, y + 9.5, 'normal', 9, INK, { align: 'center' });
    text(doc, COMPANY, cx, y + 14, 'normal', 8.5, INK, { align: 'center' });
  }
  function proof(doc, d, y) {
    qr(doc, d.code, 17, y, 26);
    text(doc, 'Scan to verify', 46, y + 7, 'bold', 9.5, INK);
    text(doc, d.code, 46, y + 12, 'normal', 9.5, INK);
    text(doc, 'Registered MSME', 46, y + 19, 'bold', 8.5, INK);
    text(doc, UDYAM, 46, y + 23, 'normal', 8.5, INK);
  }

  function certificate(doc, d, s) {
    const workshop = d.doc_type === 'workshop_certificate';
    base(doc, s, 10, 34);
    if (!s.logo) text(doc, 'BEVARAH SOLUTIONS', CENTER, 52, 'bold', 14, INK, { align: 'center' });
    text(doc, 'CERTIFICATE', CENTER, 74, 'bold', 40, TITLE, { align: 'center' });
    text(doc, !workshop ? 'OF ACHIEVEMENT' : d.award === 'participation' ? 'OF PARTICIPATION' : 'OF COMPLETION',
      CENTER, 84, 'normal', 17, INK, { align: 'center' });
    text(doc, date(d.issue_date), RIGHT, 95, 'normal', 12, INK, { align: 'right' });
    text(doc, workshop ? 'SUBJECT: WORKSHOP CERTIFICATE' : 'SUBJECT: INTERNSHIP COMPLETION', LEFT, 106, 'bold', 12, INK);

    const when = d.start_date === d.end_date ? 'on **' + date(d.start_date) + '**'
      : 'from **' + date(d.start_date) + '** to **' + date(d.end_date) + '**';
    const who = '**' + d.person_name + '**' + (d.college ? ' of **' + d.college + '**' : '');
    const width = RIGHT - LEFT, size = 13, lead = 8;
    let y = 119;
    y = rich(doc, 'This is to certify that ' + who + (workshop
      ? (d.award === 'participation' ? ' took part in the workshop **' : ' has successfully completed the workshop **') + d.program + '** conducted by '
      : ' has successfully completed an internship in **' + d.program + '** with ') + COMPANY + ' ' + when + '.', LEFT, y, width, size, lead) + 5;
    const facts = [];
    if (d.project) facts.push('During this period, the intern worked on the project titled “**' + d.project + '**”.');
    if (d.hours) facts.push('Total duration: **' + Number(d.hours) + ' hours**.');
    if (d.grade) facts.push('Grade: **' + d.grade + '**.');
    if (facts.length) y = rich(doc, facts.join(' '), LEFT, y, width, size, lead) + 5;
    rich(doc, 'We wish them all the best in their future endeavours.', LEFT, y, width, size, lead);
    signature(doc, s, 226);
    proof(doc, d, 240);
  }

  function weeks(d) {
    const days = Math.round((Date.parse(d.end_date) - Date.parse(d.start_date)) / 86400000) + 1;
    const n = Math.round(days / 7);
    return days < 14 ? days + (days === 1 ? ' day' : ' days') : n + ' weeks';
  }

  function offerLetter(doc, d, s) {
    base(doc, s, 5, 28);
    text(doc, 'BEVARAH SOLUTIONS PRIVATE LIMITED', CENTER, 41, 'bold', 17, INK, { align: 'center' });
    text(doc, 'INTERNSHIP OFFER LETTER', LEFT, 53, 'bold', 15, BLUE);
    const width = RIGHT - LEFT;
    let y = rich(doc, '**Offer letter no.:** ' + d.code, LEFT, 59.5, width, 10, 5);
    y = rich(doc, '**Date:** ' + date(d.issue_date), LEFT, y, width, 10, 5) + 3;
    y = rich(doc, '**To,**', LEFT, y, width, 10, 5);
    y = rich(doc, '**' + d.person_name + '**', LEFT, y, width, 11, 5);
    if (d.college) y = rich(doc, d.college, LEFT, y, width, 10, 5);
    if (d.email) y = rich(doc, d.email, LEFT, y, width, 10, 5);
    y = rich(doc, '**Subject: Offer of internship in ' + d.program + '**', LEFT, y + 2.5, width, 10.5, 5) + 2.5;
    const para = (t) => { y = rich(doc, t, LEFT, y, width, 9.5, 4.7) + 2.4; };
    para('Dear **' + d.person_name + '**,');
    para('We are pleased to inform you that you have been selected for the **' + d.program + '** internship program at **' + COMPANY + '**. During the internship you will gain practical experience through structured learning, assignments and project work.');
    [['Internship', d.program], ['Duration', weeks(d)], ['Start date', date(d.start_date)], ['End date', date(d.end_date)], ['Mode', d.mode],
      ['Project', d.project], ['Stipend', d.stipend], ['Fee payable by you', d.fee]].filter((r) => r[1]).forEach(([label, value]) => {
      text(doc, label, LEFT, y, 'normal', 9.5, GREY);
      y = rich(doc, '**' + value + '**', LEFT + 42, y, width - 42, 9.5, 5);
    });
    y += 2.5;
    para('You are expected to take part in the assigned activities, complete your assignments and project work, follow the guidance of your mentor, and behave professionally throughout the program.');
    para('Once you have completed the internship requirements, you will be eligible to receive an **Internship Completion Certificate** from **' + COMPANY + '**.');
    para('This internship is for learning, practical exposure and skill development. Completing it is not an offer of employment and does not guarantee employment with us or any other organization.');
    para('We welcome you to the internship program and wish you a rewarding learning experience.');
    signature(doc, s, 240);
    proof(doc, d, 243);
    const foot = [s.address && s.address.replace(/\s*\n\s*/g, ', '), 'hello@bevarahsolutions.com', 'www.bevarahsolutions.com'].filter(Boolean).join('  |  ');
    text(doc, COMPANY + (s.cin ? '  |  CIN ' + s.cin : ''), CENTER, 279, 'bold', 8.5, INK, { align: 'center' });
    doc.setFont('normal', 'normal'); doc.setFontSize(7.5);
    text(doc, doc.splitTextToSize(foot, 150), CENTER, 283.5, 'normal', 7.5, INK, { align: 'center', lineHeightFactor: 1.3 });
  }

  // docs: rows from the database. Returns one PDF holding all of them.
  async function build(docs, settings) {
    await Promise.all([loadFonts(), loadArt()]);
    const doc = newDoc('portrait');
    docs.forEach((d, i) => {
      if (i) doc.addPage('a4', 'portrait');
      (d.doc_type === 'offer_letter' ? offerLetter : certificate)(doc, d, settings);
    });
    doc.setProperties({ title: docs.length === 1 ? docs[0].code : 'Bevarah documents', author: COMPANY });
    return doc;
  }
  return { build };
})();
