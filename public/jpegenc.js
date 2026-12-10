/* Progressive JPEG encoder (SOF2, spectral selection, 4:4:4, standard Huffman tables).
   Works as a Web Worker (postMessage {rgba, width, height, quality, dpi}) and as a Node module. */
(function (root) {
  'use strict';
  var ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
    35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
  var YQ = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
    18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  var CQ = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
    99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99];
  var DC_L_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], DC_L_VAL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  var DC_C_BITS = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], DC_C_VAL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  var AC_L_BITS = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
  var AC_L_VAL = [0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
    0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
    0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
    0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
    0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
    0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
    0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa];
  var AC_C_BITS = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
  var AC_C_VAL = [0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
    0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
    0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
    0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
    0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
    0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
    0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa];

  function huff(bits, vals) {            // Annex C: canonical codes, table indexed by symbol -> [code, length]
    var t = {}, code = 0, k = 0;
    for (var len = 1; len <= 16; len++) {
      for (var i = 0; i < bits[len - 1]; i++) t[vals[k++]] = [code++, len];
      code <<= 1;
    }
    return t;
  }
  function qtable(base, quality) {
    var q = Math.max(1, Math.min(100, quality | 0)), s = q < 50 ? 5000 / q : 200 - 2 * q, t = new Int32Array(64);
    for (var i = 0; i < 64; i++) t[i] = Math.max(1, Math.min(255, Math.floor((base[i] * s + 50) / 100)));
    return t;                              // natural order
  }
  var COS = new Float64Array(64);
  for (var x = 0; x < 8; x++) for (var u = 0; u < 8; u++) COS[x * 8 + u] = Math.cos((2 * x + 1) * u * Math.PI / 16) * (u === 0 ? Math.SQRT1_2 : 1) / 2;

  function encode(rgba, width, height, quality, dpi) {
    var bw = (width + 7) >> 3, bh = (height + 7) >> 3, nb = bw * bh;
    var QT = [qtable(YQ, quality), qtable(CQ, quality)];
    var coef = [new Int16Array(nb * 64), new Int16Array(nb * 64), new Int16Array(nb * 64)];
    var blk = [new Float64Array(64), new Float64Array(64), new Float64Array(64)], tmp = new Float64Array(64), F = new Float64Array(64);
    for (var by = 0; by < bh; by++) for (var bx = 0; bx < bw; bx++) {
      for (var yy = 0; yy < 8; yy++) {
        var py = Math.min(height - 1, by * 8 + yy);
        for (var xx = 0; xx < 8; xx++) {
          var px = Math.min(width - 1, bx * 8 + xx), o = (py * width + px) * 4;
          var R = rgba[o], G = rgba[o + 1], B = rgba[o + 2], i = yy * 8 + xx;
          blk[0][i] = 0.299 * R + 0.587 * G + 0.114 * B - 128;
          blk[1][i] = -0.168736 * R - 0.331264 * G + 0.5 * B;
          blk[2][i] = 0.5 * R - 0.418688 * G - 0.081312 * B;
        }
      }
      var b = by * bw + bx;
      for (var c = 0; c < 3; c++) {
        var f = blk[c], q = QT[c ? 1 : 0];
        for (var y = 0; y < 8; y++) for (var uu = 0; uu < 8; uu++) {       // rows
          var acc = 0; for (var x2 = 0; x2 < 8; x2++) acc += f[y * 8 + x2] * COS[x2 * 8 + uu]; tmp[y * 8 + uu] = acc;
        }
        for (var v = 0; v < 8; v++) for (var u2 = 0; u2 < 8; u2++) {          // columns
          var acc2 = 0; for (var y2 = 0; y2 < 8; y2++) acc2 += tmp[y2 * 8 + u2] * COS[y2 * 8 + v]; F[v * 8 + u2] = acc2;
        }
        var out = coef[c], base = b * 64;
        for (var k = 0; k < 64; k++) { var n = ZZ[k]; out[base + k] = Math.round(F[n] / q[n]); }
      }
    }
    // ---- bitstream
    var bytes = [], acc3 = 0, nbits = 0;
    function w8(v) { bytes.push(v & 255); }
    function w16(v) { bytes.push((v >> 8) & 255, v & 255); }
    function bits(code, len) {
      acc3 = (acc3 << len) | code; nbits += len;
      while (nbits >= 8) { var byte = (acc3 >> (nbits - 8)) & 255; bytes.push(byte); if (byte === 255) bytes.push(0); nbits -= 8; acc3 &= (1 << nbits) - 1; }
    }
    function flush() { if (nbits > 0) bits((1 << (8 - nbits)) - 1, 8 - nbits); acc3 = 0; nbits = 0; }
    function cat(v) { v = v < 0 ? -v : v; var n = 0; while (v) { n++; v >>= 1; } return n; }
    function val(v, n) { return v < 0 ? (v - 1) & ((1 << n) - 1) : v; }
    var DC = [huff(DC_L_BITS, DC_L_VAL), huff(DC_C_BITS, DC_C_VAL)], AC = [huff(AC_L_BITS, AC_L_VAL), huff(AC_C_BITS, AC_C_VAL)];
    w16(0xFFD8);
    w16(0xFFE0); w16(16); [0x4A, 0x46, 0x49, 0x46, 0].forEach(w8); w8(1); w8(1); w8(1); w16(dpi || 72); w16(dpi || 72); w8(0); w8(0);
    w16(0xFFDB); w16(2 + 65 * 2);
    for (var t = 0; t < 2; t++) { w8(t); for (var z = 0; z < 64; z++) w8(QT[t][ZZ[z]]); }
    w16(0xFFC2); w16(17); w8(8); w16(height); w16(width); w8(3);
    w8(1); w8(0x11); w8(0); w8(2); w8(0x11); w8(1); w8(3); w8(0x11); w8(1);
    var tabs = [[0, 0, DC_L_BITS, DC_L_VAL], [0, 1, DC_C_BITS, DC_C_VAL], [1, 0, AC_L_BITS, AC_L_VAL], [1, 1, AC_C_BITS, AC_C_VAL]];
    var dhtLen = 2; tabs.forEach(function (tb) { dhtLen += 17 + tb[3].length; });
    w16(0xFFC4); w16(dhtLen);
    tabs.forEach(function (tb) { w8((tb[0] << 4) | tb[1]); tb[2].forEach(w8); tb[3].forEach(w8); });
    // scan 1: DC of all components (interleaved)
    w16(0xFFDA); w16(12); w8(3); w8(1); w8(0x00); w8(2); w8(0x11); w8(3); w8(0x11); w8(0); w8(0); w8(0);
    var pred = [0, 0, 0];
    for (var bi = 0; bi < nb; bi++) for (var cc = 0; cc < 3; cc++) {
      var dc = coef[cc][bi * 64], d = dc - pred[cc]; pred[cc] = dc;
      var s = cat(d), hc = DC[cc ? 1 : 0][s]; bits(hc[0], hc[1]); if (s) bits(val(d, s), s);
    }
    flush();
    // AC scans: Y 1-5, Cb 1-63, Cr 1-63, Y 6-63
    [[0, 1, 5], [1, 1, 63], [2, 1, 63], [0, 6, 63]].forEach(function (sc) {
      var comp = sc[0], ss = sc[1], se = sc[2], T = AC[comp ? 1 : 0], C3 = coef[comp];
      w16(0xFFDA); w16(8); w8(1); w8(comp + 1); w8(comp ? 0x01 : 0x00); w8(ss); w8(se); w8(0);
      for (var bj = 0; bj < nb; bj++) {
        var run = 0, o2 = bj * 64;
        for (var k2 = ss; k2 <= se; k2++) {
          var v2 = C3[o2 + k2];
          if (v2 === 0) { run++; continue; }
          while (run > 15) { var z16 = T[0xF0]; bits(z16[0], z16[1]); run -= 16; }
          var s2 = cat(v2), h2 = T[(run << 4) | s2]; bits(h2[0], h2[1]); bits(val(v2, s2), s2); run = 0;
        }
        if (run > 0) { var eob = T[0x00]; bits(eob[0], eob[1]); }
      }
      flush();
    });
    w16(0xFFD9);
    return new Uint8Array(bytes);
  }
  var api = { encode: encode, _tables: { AC_L_VAL: AC_L_VAL, AC_C_VAL: AC_C_VAL, AC_L_BITS: AC_L_BITS, AC_C_BITS: AC_C_BITS } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
    self.onmessage = function (e) {
      var m = e.data;
      try { var out = encode(m.rgba, m.width, m.height, m.quality, m.dpi); self.postMessage({ id: m.id, jpeg: out.buffer }, [out.buffer]); }
      catch (err) { self.postMessage({ id: m.id, error: String(err) }); }
    };
  } else root.SOJpeg = api;
})(this);
