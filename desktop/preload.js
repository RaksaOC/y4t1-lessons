/* All the site gets to know or do here. */
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("spacebarDesktop", {
  platform: process.platform,
  timer: (t) => ipcRenderer.send("timer", String(t)), /* the focus timer's time, or "" */
  home: () => ipcRenderer.send("home"), /* offline.html: try again */
});
