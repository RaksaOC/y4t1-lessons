/* PowerPoint files, made in the browser: one picture on each wide slide, as sharp as the PNG.
   HubPptx.fromSheets([{ canvas, title }], { title, bg }) -> Promise<Blob>. A canvas should be 16:9. */
(function () {
  "use strict";
  var W = 12192000, H = 6858000, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', enc = new TextEncoder();
  var esc = function (s) { return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var NS = ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  var REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", CT = "application/vnd.openxmlformats-officedocument.presentationml.";
  function rels(list) { return X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(function (r, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + (/^http/.test(r[0]) ? r[0] : REL + r[0]) + '" Target="' + r[1] + '"/>'; }).join("") + "</Relationships>"; }
  var TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  function theme() {
    var col = function (n, v) { return "<a:" + n + '><a:srgbClr val="' + v + '"/></a:' + n + ">"; }, font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>', fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', three = function (s) { return s + s + s; };
    return X + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Spacebar"><a:themeElements><a:clrScheme name="Spacebar">' + col("dk1", "000000") + col("lt1", "FFFFFF") + col("dk2", "1B1C20") + col("lt2", "F1F3F5") + col("accent1", "4C6EF5") + col("accent2", "20C997") + col("accent3", "FAB005") + col("accent4", "FA5252") + col("accent5", "BE4BDB") + col("accent6", "15AABF") + col("hlink", "1C7ED6") + col("folHlink", "7048E8") +
      '</a:clrScheme><a:fontScheme name="Spacebar"><a:majorFont>' + font + "</a:majorFont><a:minorFont>" + font + '</a:minorFont></a:fontScheme><a:fmtScheme name="Spacebar"><a:fillStyleLst>' + three(fill) + "</a:fillStyleLst><a:lnStyleLst>" + three('<a:ln w="9525">' + fill + "</a:ln>") + "</a:lnStyleLst><a:effectStyleLst>" + three("<a:effectStyle><a:effectLst/></a:effectStyle>") + "</a:effectStyleLst><a:bgFillStyleLst>" + three(fill) + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>";
  }
  var TAB = null; function crc(u8) { if (!TAB) { TAB = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; } } var v = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) v = TAB[(v ^ u8[i]) & 255] ^ (v >>> 8); return (v ^ 0xFFFFFFFF) >>> 0; }
  function num(list) { var out = []; list.forEach(function (p) { for (var i = 0; i < p[1]; i++) out.push((p[0] >>> (8 * i)) & 255); }); return new Uint8Array(out); }
  /* a zip that only stores: the pictures are packed already. files: [[name, text or bytes]] */
  function zip(files, type) {
    var parts = [], dir = [], at = 0, size = 0;
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = typeof f[1] === "string" ? enc.encode(f[1]) : f[1], same = [[20, 2], [0, 2], [0, 2], [0, 2], [0x21, 2], [crc(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
      var head = num([[0x04034b50, 4]].concat(same)), row = num([[0x02014b50, 4], [20, 2]].concat(same, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]));
      parts.push(head, name, data); dir.push(row, name); at += head.length + name.length + data.length; size += row.length + name.length;
    });
    return new Blob(parts.concat(dir, num([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])), { type: type });
  }
  async function fromSheets(list, o) {
    o = o || {}; var bg = /^#[0-9a-f]{6}$/i.test(o.bg || "") ? o.bg.slice(1).toUpperCase() : "FFFFFF", files = [], ids = "", types = "", n = list.length;
    var back = '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="' + bg + '"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>', map = "<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>";
    for (var i = 1; i <= n; i++) {
      var it = list[i - 1], pic = await new Promise(function (ok) { it.canvas.toBlob(ok, "image/png"); }); if (!pic) throw new Error("too big");
      files.push(["ppt/media/image" + i + ".png", new Uint8Array(await pic.arrayBuffer())], ["ppt/slides/_rels/slide" + i + ".xml.rels", rels([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["image", "../media/image" + i + ".png"]])],
        ["ppt/slides/slide" + i + ".xml", X + "<p:sld" + NS + "><p:cSld>" + back + "<p:spTree>" + TREE + '<p:pic><p:nvPicPr><p:cNvPr id="2" name="Picture" descr="' + esc(it.title) + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + W + '" cy="' + H + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld>' + map + "</p:sld>"]);
      ids += '<p:sldId id="' + (255 + i) + '" r:id="rId' + (i + 2) + '"/>'; types += '<Override PartName="/ppt/slides/slide' + i + '.xml" ContentType="' + CT + 'slide+xml"/>';
    }
    var slides = list.map(function (x, k) { return ["slide", "slides/slide" + (k + 1) + ".xml"]; });
    return zip([
      ["[Content_Types].xml", X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="' + CT + 'presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="' + CT + 'slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="' + CT + 'slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' + types + "</Types>"],
      ["_rels/.rels", rels([["officeDocument", "ppt/presentation.xml"], ["http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"]])],
      ["docProps/core.xml", X + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(o.title) + "</dc:title></cp:coreProperties>"],
      ["ppt/presentation.xml", X + "<p:presentation" + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + ids + '</p:sldIdLst><p:sldSz cx="' + W + '" cy="' + H + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'],
      ["ppt/_rels/presentation.xml.rels", rels([["slideMaster", "slideMasters/slideMaster1.xml"], ["theme", "theme/theme1.xml"]].concat(slides))],
      ["ppt/theme/theme1.xml", theme()],
      ["ppt/slideMasters/slideMaster1.xml", X + "<p:sldMaster" + NS + "><p:cSld>" + back + "<p:spTree>" + TREE + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>'],
      ["ppt/slideMasters/_rels/slideMaster1.xml.rels", rels([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["theme", "../theme/theme1.xml"]])],
      ["ppt/slideLayouts/slideLayout1.xml", X + "<p:sldLayout" + NS + ' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>' + TREE + "</p:spTree></p:cSld>" + map + "</p:sldLayout>"],
      ["ppt/slideLayouts/_rels/slideLayout1.xml.rels", rels([["slideMaster", "../slideMasters/slideMaster1.xml"]])]
    ].concat(files), CT + "presentation");
  }
  window.HubPptx = { fromSheets: fromSheets };
})();
