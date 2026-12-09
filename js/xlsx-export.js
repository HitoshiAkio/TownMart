(function () {
  "use strict";

  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    return new TextEncoder().encode(String(str));
  }

  function buildZip(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0x0f) << 5) |
      (now.getDate() & 0x1f);

    entries.forEach(function (entry) {
      const nameBytes = encodeUtf8(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : encodeUtf8(entry.data);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true); // STORE (uncompressed)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    });

    let centralSize = 0;
    centralParts.forEach(function (part) {
      centralSize += part.length;
    });

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    localParts.forEach(function (part) {
      out.set(part, pos);
      pos += part.length;
    });
    centralParts.forEach(function (part) {
      out.set(part, pos);
      pos += part.length;
    });
    out.set(eocd, pos);
    return out;
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function colLetter(index) {
    let n = index + 1;
    let s = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function sanitizeSheetName(name, usedNames) {
    let base = String(name || "Sheet")
      .replace(/[\\/*?:[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 31) || "Sheet";
    let candidate = base;
    let counter = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      const suffix = " " + counter++;
      candidate = base.slice(0, 31 - suffix.length) + suffix;
    }
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  // Style indices in xl/styles.xml:
  // 0: Default
  // 1: TitleBanner (14pt bold dark)
  // 2: Subtitle (10pt muted)
  // 3: Header (11pt bold white on #E77C1F orange + border)
  // 4: Cell (10.5pt dark + border)
  // 5: CellAlt (10.5pt dark on #FFF9F3 + border)
  // 6: Number (right aligned + border)
  // 7: NumberAlt (right aligned on #FFF9F3 + border)
  // 8: Currency (#,##0.00 right aligned + border)
  // 9: CurrencyAlt (#,##0.00 right aligned on #FFF9F3 + border)
  // 10: StatusDanger (bold #B42318 on #FEE4E2 center + border)
  // 11: StatusWarn (bold #B54708 on #FEF0C7 center + border)
  // 12: EmptyRow (italic muted center + border)
  const STYLES_XML =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="1">' +
        '<numFmt numFmtId="164" formatCode="#,##0.00"/>' +
      "</numFmts>" +
      '<fonts count="6">' +
        '<font><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="14"/><color rgb="FF1E293B"/><name val="Calibri"/></font>' +
        '<font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="10"/><color rgb="FFB42318"/><name val="Calibri"/></font>' +
        '<font><b/><sz val="10"/><color rgb="FFB54708"/><name val="Calibri"/></font>' +
      "</fonts>" +
      '<fills count="6">' +
        '<fill><patternFill patternType="none"/></fill>' +
        '<fill><patternFill patternType="gray125"/></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFE77C1F"/><bgColor indexed="64"/></patternFill></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF9F3"/><bgColor indexed="64"/></patternFill></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFFEE4E2"/><bgColor indexed="64"/></patternFill></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFFEF0C7"/><bgColor indexed="64"/></patternFill></fill>' +
      "</fills>" +
      '<borders count="2">' +
        "<border><left/><right/><top/><bottom/><diagonal/></border>" +
        '<border>' +
          '<left style="thin"><color rgb="FFE2E8F0"/></left>' +
          '<right style="thin"><color rgb="FFE2E8F0"/></right>' +
          '<top style="thin"><color rgb="FFE2E8F0"/></top>' +
          '<bottom style="thin"><color rgb="FFE2E8F0"/></bottom>' +
          "<diagonal/>" +
        "</border>" +
      "</borders>" +
      '<cellStyleXfs count="1">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
      "</cellStyleXfs>" +
      '<cellXfs count="13">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
        '<xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      "</cellXfs>" +
    "</styleSheet>";

  function makeCellXml(ref, rawVal, styleIndex) {
    if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
      return '<c r="' + ref + '" s="' + styleIndex + '"><v>' + rawVal + "</v></c>";
    }
    return (
      '<c r="' +
      ref +
      '" t="inlineStr" s="' +
      styleIndex +
      '"><is><t xml:space="preserve">' +
      escapeXml(rawVal) +
      "</t></is></c>"
    );
  }

  function buildWorksheetXml(sheet) {
    const columns = sheet.columns || [];
    const rows = sheet.rows || [];
    const colCount = Math.max(1, columns.length);
    const lastCol = colLetter(colCount - 1);

    const colsXml =
      "<cols>" +
      columns
        .map(function (col, idx) {
          const widthChars = Math.max(10, Math.round((col.width || 110) / 6.5));
          return (
            '<col min="' +
            (idx + 1) +
            '" max="' +
            (idx + 1) +
            '" width="' +
            widthChars +
            '" customWidth="1"/>'
          );
        })
        .join("") +
      "</cols>";

    const rowXmlParts = [];
    const merges = [];

    // Row 1: Title Banner
    rowXmlParts.push(
      '<row r="1" ht="26" customHeight="1">' +
        makeCellXml("A1", sheet.bannerTitle || sheet.name || "Report", 1) +
        "</row>",
    );
    if (colCount > 1) merges.push("A1:" + lastCol + "1");

    // Row 2: Subtitle
    rowXmlParts.push(
      '<row r="2" ht="18" customHeight="1">' +
        makeCellXml("A2", sheet.subtitle || "", 2) +
        "</row>",
    );
    if (colCount > 1) merges.push("A2:" + lastCol + "2");

    // Row 3: Blank spacer
    rowXmlParts.push('<row r="3" ht="10" customHeight="1"/>');

    // Row 4: Header row
    rowXmlParts.push(
      '<row r="4" ht="24" customHeight="1">' +
        columns
          .map(function (col, cIdx) {
            return makeCellXml(colLetter(cIdx) + "4", col.label || "", 3);
          })
          .join("") +
        "</row>",
    );

    if (!rows.length) {
      rowXmlParts.push(
        '<row r="5" ht="22" customHeight="1">' +
          makeCellXml("A5", "No products in this list right now.", 12) +
          "</row>",
      );
      if (colCount > 1) merges.push("A5:" + lastCol + "5");
    } else {
      rows.forEach(function (row, rIdx) {
        const excelRow = rIdx + 5;
        const isAlt = rIdx % 2 === 1;
        const cells = row
          .map(function (cell, cIdx) {
            const col = columns[cIdx] || {};
            const isObj = cell && typeof cell === "object" && "value" in cell;
            const rawVal = isObj ? cell.value : cell;
            const statusStyle = isObj ? cell.style : "";
            const isNum = typeof rawVal === "number" && Number.isFinite(rawVal);

            let s = isAlt ? 5 : 4;
            if (statusStyle === "StatusDanger") s = 10;
            else if (statusStyle === "StatusWarn") s = 11;
            else if (col.format === "currency" && isNum) s = isAlt ? 9 : 8;
            else if (isNum) s = isAlt ? 7 : 6;

            return makeCellXml(colLetter(cIdx) + excelRow, rawVal, s);
          })
          .join("");
        rowXmlParts.push('<row r="' + excelRow + '" ht="21" customHeight="1">' + cells + "</row>");
      });
    }

    const mergeXml = merges.length
      ? '<mergeCells count="' +
        merges.length +
        '">' +
        merges
          .map(function (ref) {
            return '<mergeCell ref="' + ref + '"/>';
          })
          .join("") +
        "</mergeCells>"
      : "";

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
        colsXml +
        "<sheetData>" +
          rowXmlParts.join("") +
        "</sheetData>" +
        mergeXml +
      "</worksheet>"
    );
  }

  function buildTownMartXlsxBytes(sheets) {
    const usedNames = new Set();
    const normalizedSheets = (sheets || []).map(function (sheet, idx) {
      return Object.assign({}, sheet, {
        safeName: sanitizeSheetName(sheet.name || "Sheet " + (idx + 1), usedNames),
        sheetIndex: idx + 1,
      });
    });

    const contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        normalizedSheets
          .map(function (s) {
            return (
              '<Override PartName="/xl/worksheets/sheet' +
              s.sheetIndex +
              '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            );
          })
          .join("") +
      "</Types>";

    const rootRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>";

    const workbookXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        "<sheets>" +
          normalizedSheets
            .map(function (s) {
              return (
                '<sheet name="' +
                escapeXml(s.safeName) +
                '" sheetId="' +
                s.sheetIndex +
                '" r:id="rId' +
                s.sheetIndex +
                '"/>'
              );
            })
            .join("") +
        "</sheets>" +
      "</workbook>";

    const workbookRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        normalizedSheets
          .map(function (s) {
            return (
              '<Relationship Id="rId' +
              s.sheetIndex +
              '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' +
              s.sheetIndex +
              '.xml"/>'
            );
          })
          .join("") +
        '<Relationship Id="rId' +
        (normalizedSheets.length + 1) +
        '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      "</Relationships>";

    const zipEntries = [
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rootRels },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", data: workbookRels },
      { name: "xl/styles.xml", data: STYLES_XML },
    ];

    normalizedSheets.forEach(function (sheet) {
      zipEntries.push({
        name: "xl/worksheets/sheet" + sheet.sheetIndex + ".xml",
        data: buildWorksheetXml(sheet),
      });
    });

    return buildZip(zipEntries);
  }

  function buildTownMartXlsxBlob(sheets) {
    const bytes = buildTownMartXlsxBytes(sheets);
    return new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  if (typeof window !== "undefined") {
    window.buildTownMartXlsxBytes = buildTownMartXlsxBytes;
    window.buildTownMartXlsxBlob = buildTownMartXlsxBlob;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { buildTownMartXlsxBytes: buildTownMartXlsxBytes };
  }
})();
