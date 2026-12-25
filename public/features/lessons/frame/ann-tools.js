/* The tools to mark a lesson with: their names, keys, colours, sizes and icons. annotate.js works them inside the lesson; in Studio the buttons are in
   the bar on top (lesson-bar.js), on a shared lesson in a toolbar of its own. */
(function(){
  "use strict";
  var HL=[{id:"yellow",v:"#ffd43b",n:"Yellow"},{id:"green",v:"#69db7c",n:"Green"},{id:"blue",v:"#74c0fc",n:"Blue"},{id:"pink",v:"#f783ac",n:"Pink"},{id:"orange",v:"#ffa94d",n:"Orange"},{id:"purple",v:"#b197fc",n:"Purple"}];
  var INK=[{id:"ink",v:"var(--ink)",n:"Text colour"},{id:"red",v:"#e03131",n:"Red"},{id:"orange",v:"#f76707",n:"Orange"},{id:"yellow",v:"#f59f00",n:"Yellow"},{id:"green",v:"#2f9e44",n:"Green"},{id:"blue",v:"#1c7ed6",n:"Blue"},{id:"purple",v:"#7048e8",n:"Purple"},{id:"pink",v:"#d6336c",n:"Pink"}];
  var SIZES=[{n:"Thin",w:2,fs:14},{n:"Medium",w:4,fs:18},{n:"Thick",w:8,fs:26}];
  var STYLES=[{id:"hl",n:"Highlight"},{id:"ul",n:"Underline"},{id:"st",n:"Strike through"}];
  var TOOLS=[
    {id:"select",n:"Select",d:"Read, scroll and select text as usual",k:"V"},
    {id:"highlight",n:"Highlighter",d:"Select text and it's coloured straight away",k:"H"},
    {id:"pen",n:"Pen",d:"Draw freehand. It sticks to the paragraph under it",k:"P"},
    {id:"marker",n:"Marker",d:"A wide, see-through stroke for marking up",k:"M"},
    {id:"line",n:"Line",d:"Drag to draw. Hold Shift to snap to 45\u00b0",k:"L"},
    {id:"arrow",n:"Arrow",d:"Drag from tail to tip. Hold Shift to snap to 45\u00b0",k:"A"},
    {id:"rect",n:"Rectangle",d:"Drag to box something in. Hold Shift for a square",k:"R"},
    {id:"ellipse",n:"Ellipse",d:"Drag to circle something. Hold Shift for a circle",k:"O"},
    {id:"text",n:"Text",d:"Click where the label should go, then type",k:"T"},
    {id:"note",n:"Sticky note",d:"Click to pin a note. Drag its bar to move it",k:"N"},
    {id:"eraser",n:"Eraser",d:"Drag over drawings to delete them",k:"E"}
  ];
  var ICON={
    select:'<path d="M6 3l12 9-5.5 1.2L15 19l-2.4 1.2-2.6-5.6L6 18z"/>',
    highlight:'<path d="M14.5 4.5l5 5L11 18H6v-5z"/><path d="M4 21h16" stroke-width="3" stroke="var(--ann-cur,currentColor)"/>',
    pen:'<path d="M4 20l1.2-4.8L16 4.4a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.8 18.8z"/><path d="M14 6.5l3.5 3.5"/>',
    marker:'<path d="M8 15l-3 3v2h5l3-3"/><path d="M8 15l8.5-8.5a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L11 18z"/>',
    line:'<path d="M5 19L19 5"/>',
    arrow:'<path d="M5 19L19 5M10 5h9v9"/>',
    rect:'<rect x="3.5" y="6" width="17" height="12" rx="1.5"/>',
    ellipse:'<ellipse cx="12" cy="12" rx="9" ry="6.5"/>',
    text:'<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6"/>',
    note:'<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>',
    eraser:'<path d="M8 20h12"/><path d="M4.6 15.4l9.2-9.2a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11.5 18.5 7.5 19z"/><path d="M9 10.8l5.2 5.2"/>',
    undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    music:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    grip:'<path d="M8 9h.01M12 9h.01M16 9h.01M8 14h.01M12 14h.01M16 14h.01" stroke-width="2.8"/>',
    timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5M12 3v3"/>',
    eyeoff:'<path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M4 4l16 16"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
    close:'<path d="M6 6l12 12M18 6L6 18"/>',
    copy:'<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15"/>',
    trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    ul:'<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    st:'<path d="M4 12h16"/><path d="M16.5 7.5C16 5.8 14.3 5 12 5c-2.5 0-4 1.2-4 3 0 1.5 1 2.4 3 3M8 16.5c.5 1.6 2 2.5 4 2.5 2.6 0 4.2-1.2 4.2-3 0-.9-.3-1.6-.9-2.2"/>',
    hl:'<rect x="4" y="7" width="16" height="10" rx="1.5" fill="currentColor" fill-opacity=".3"/><path d="M8 14l2.5-5h1L14 14M8.8 12.5h4.4"/>',
    comment:'<path d="M4 5h16v11H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    pin:'<path d="M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    min:'<path d="M6 12h12"/>',
    dup:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
    annot:'<path d="M4 20l1.2-4.8L15 5.4a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.8 18.8z"/><path d="M13 20h7"/>'
  };
  window.AnnTools={HL:HL,INK:INK,SIZES:SIZES,STYLES:STYLES,TOOLS:TOOLS,ICON:ICON};
})();
