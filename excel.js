'use strict';
/* Maakt een echt .xlsx-bestand in de browser, zonder bibliotheek en zonder server. */

const maakXlsx = (() => {
  const enc = new TextEncoder();
  const crcTabel = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTabel[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const xml = s => String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const kolom = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

  function zip(bestanden) {
    const delen = [], index = [];
    let plek = 0;
    for (const [naam, tekst] of bestanden) {
      const n = enc.encode(naam), data = enc.encode(tekst), c = crc(data);
      const kop = new DataView(new ArrayBuffer(30));
      kop.setUint32(0, 0x04034b50, true); kop.setUint16(4, 20, true); kop.setUint16(6, 0x0800, true);
      kop.setUint16(12, 0x21, true); kop.setUint32(14, c, true);
      kop.setUint32(18, data.length, true); kop.setUint32(22, data.length, true); kop.setUint16(26, n.length, true);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint16(14, 0x21, true); cen.setUint32(16, c, true);
      cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, n.length, true);
      cen.setUint32(42, plek, true);
      delen.push(kop, n, data); index.push(cen, n);
      plek += 30 + n.length + data.length;
    }
    const lengte = index.reduce((s, d) => s + d.byteLength, 0);
    const eind = new DataView(new ArrayBuffer(22));
    eind.setUint32(0, 0x06054b50, true); eind.setUint16(8, bestanden.length, true); eind.setUint16(10, bestanden.length, true);
    eind.setUint32(12, lengte, true); eind.setUint32(16, plek, true);
    return new Blob([...delen, ...index, eind], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* kolommen: [{ kop, breed, datum }], rijen: arrays met tekst (datums als jjjj-mm-dd) */
  return function (blad, kolommen, rijen) {
    const cel = (w, r, k, stijl) => `<c r="${kolom(k)}${r}" t="inlineStr" s="${stijl}"><is><t xml:space="preserve">${xml(w)}</t></is></c>`;
    const datum = (iso, r, k) => `<c r="${kolom(k)}${r}" s="2"><v>${Date.parse(iso + 'T00:00:00Z') / 864e5 + 25569}</v></c>`;
    const regels = [`<row r="1">${kolommen.map((k, i) => cel(k.kop, 1, i, 1)).join('')}</row>`];
    rijen.forEach((rij, i) => {
      const r = i + 2;
      regels.push(`<row r="${r}">${rij.map((w, k) => !w ? '' : kolommen[k].datum ? datum(w, r, k) : cel(w, r, k, 3)).join('')}</row>`);
    });
    const bereik = `A1:${kolom(kolommen.length - 1)}${rijen.length + 1}`;
    const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const kop = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zip([
      ['[Content_Types].xml', `${kop}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/></Types>`],
      ['_rels/.rels', `${kop}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${kop}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="${xml(blad)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${kop}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${kop}<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\-mm\\-yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCFE3EA"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${kop}<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${kolommen.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.breed}" customWidth="1"/>`).join('')}</cols><sheetData>${regels.join('')}</sheetData><autoFilter ref="${bereik}"/></worksheet>`],
    ]);
  };
})();
