/* Minimal PDF writer (JPEG pages, Trim/Bleed boxes, corner trim marks) and ZIP writer (stored). */
(function (root) {
  'use strict';
  var enc = new TextEncoder();
  function concat(parts) {
    var n = 0; parts.forEach(function (p) { n += p.length; });
    var out = new Uint8Array(n), o = 0; parts.forEach(function (p) { out.set(p, o); o += p.length; }); return out;
  }
  function num(v) { return (Math.round(v * 1000) / 1000).toString(); }
  function pdfStr(s) {   // UTF-16BE text string for the Info dictionary
    var h = 'FEFF'; for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16).toUpperCase()).slice(-4); return '<' + h + '>';
  }
  /* pages: [{w, h (pt), jpeg (Uint8Array), iw, ih (px), x, y, dw, dh (pt), trim?, bleed? ([x0,y0,x1,y1] pt), marks?: {trim, bleed, offset, length}}] */
  function makePDF(pages, title) {
    var chunks = [], offs = [], pos = 0;
    function push(b) { chunks.push(b); pos += b.length; }
    function obj(id, body, stream) {
      offs[id] = pos;
      push(enc.encode(id + ' 0 obj\n' + body + (stream ? '\nstream\n' : '\nendobj\n')));
      if (stream) { push(stream); push(enc.encode('\nendstream\nendobj\n')); }
    }
    push(new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 226, 227, 207, 211, 10]));   // %PDF-1.4 + binary comment
    var n = pages.length, kids = [];
    for (var i = 0; i < n; i++) kids.push((4 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>');
    obj(3, '<< /Title ' + pdfStr(title || 'Spectrum Outlet') + ' /Producer (Spectrum Outlet partner app) >>');
    pages.forEach(function (p, i) {
      var pid = 4 + i * 3, cid = pid + 1, iid = pid + 2;
      var c = 'q ' + num(p.dw) + ' 0 0 ' + num(p.dh) + ' ' + num(p.x) + ' ' + num(p.y) + ' cm /Im0 Do Q\n';
      if (p.marks) {
        var t = p.marks.trim, o = p.marks.offset, L = p.marks.length;
        c += '0 0 0 1 K 0.25 w\n';
        [[t[0], -1], [t[2], 1]].forEach(function (X) {
          [[t[1], -1], [t[3], 1]].forEach(function (Y) {
            c += num(X[0] + X[1] * o) + ' ' + num(Y[0]) + ' m ' + num(X[0] + X[1] * (o + L)) + ' ' + num(Y[0]) + ' l S\n';
            c += num(X[0]) + ' ' + num(Y[0] + Y[1] * o) + ' m ' + num(X[0]) + ' ' + num(Y[0] + Y[1] * (o + L)) + ' l S\n';
          });
        });
      }
      var boxes = '/MediaBox [0 0 ' + num(p.w) + ' ' + num(p.h) + ']';
      if (p.trim) boxes += ' /TrimBox [' + p.trim.map(num).join(' ') + ']';
      if (p.bleed) boxes += ' /BleedBox [' + p.bleed.map(num).join(' ') + ']';
      var annots = p.links && p.links.length ? ' /Annots [' + p.links.map(function (l) {
        return '<< /Type /Annot /Subtype /Link /Rect [' + l.rect.map(num).join(' ') + '] /Border [0 0 0] /Dest [' + (4 + l.to * 3) + ' 0 R /XYZ 0 ' + num(pages[l.to].h) + ' 0] >>';
      }).join(' ') + ']' : '';
      obj(pid, '<< /Type /Page /Parent 2 0 R ' + boxes + annots + ' /Resources << /XObject << /Im0 ' + iid + ' 0 R >> >> /Contents ' + cid + ' 0 R >>');
      var cb = enc.encode(c);
      obj(cid, '<< /Length ' + cb.length + ' >>', cb);
      obj(iid, '<< /Type /XObject /Subtype /Image /Width ' + p.iw + ' /Height ' + p.ih + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>', p.jpeg);
    });
    var total = 4 + n * 3, xref = pos, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var k = 1; k < total; k++) x += ('0000000000' + offs[k]).slice(-10) + ' 00000 n \n';
    x += 'trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    push(enc.encode(x));
    return concat(chunks);
  }
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  /* files: [{name, data: Uint8Array}] -> stored (uncompressed) ZIP */
  function makeZip(files, date) {
    var d = date || new Date();
    var dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    var parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosT, true); h.setUint16(12, dosD, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + sz;
    });
    var cd = concat(central), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cd.length, true); e.setUint32(16, off, true);
    return concat(parts.concat([cd, new Uint8Array(e.buffer)]));
  }
  var api = { makePDF: makePDF, makeZip: makeZip, crc32: crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SOExport = api;
})(this);
